import React, { useState } from 'react';
import { Upload, Download, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Badge, Button, Card, CardContent, CardHeader, DataTable, PageHeader } from '../../components/ui';

// Backend (routes/student_import.py, prefix /admin/students, admin only):
//   POST /upload   multipart "file" (.xlsx/.xls) -> validation preview { valid_records, errors, ... }
//   POST /import   { filename, students: valid_records } -> { imported, failed }
//   GET  /template -> .xlsx template (needs the auth header, so it is fetched as a blob)
const detailText = (err, fallback) => {
  const d = err.response?.data?.detail;
  return typeof d === 'string' ? d : fallback;
};

export function AdminDataImportPage() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [summary, setSummary] = useState(null);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setPreview(null);
    setSummary(null);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const { data } = await api.post('/admin/students/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreview(data);
    } catch (err) {
      toast.error(detailText(err, 'Validation failed'));
    } finally {
      setUploading(false);
    }
  };

  const handleImport = async () => {
    if (!preview?.valid_records?.length) return;
    setImporting(true);
    try {
      const { data } = await api.post('/admin/students/import', {
        filename: preview.filename,
        students: preview.valid_records,
      });
      setSummary(data);
      setPreview(null);
      setFile(null);
      toast.success(`${data.imported} student(s) imported`);
    } catch (err) {
      toast.error(detailText(err, 'Import failed'));
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const res = await api.get('/admin/students/template', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'student_import_template.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download the template');
    }
  };

  return (
    <div className="scme-page">
      <PageHeader title="Bulk Data Import" subtitle="Validate and import institutional student rosters" />

      <Card style={{ maxWidth: 640 }}>
        <CardHeader title="1. Upload Excel Roster" description="Rows are validated before anything is saved." />
        <CardContent>
          <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input
              type="file"
              aria-label="Student roster Excel file"
              accept=".xlsx,.xls"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setPreview(null);
              }}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button type="submit" loading={uploading} disabled={!file} icon={<Upload size={14} />}>
                Validate File
              </Button>
              <Button type="button" variant="outline" icon={<Download size={14} />} onClick={downloadTemplate}>
                Download Template
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader
            title="2. Review & Confirm"
            description={`${preview.filename} · ${preview.total_records} row(s)`}
            action={
              <div style={{ display: 'flex', gap: 6 }}>
                <Badge variant="green">{preview.valid_count} valid</Badge>
                <Badge variant={preview.error_count ? 'red' : 'default'}>{preview.error_count} with errors</Badge>
              </div>
            }
          />
          <CardContent style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {preview.errors?.length > 0 && (
              <DataTable
                data={preview.errors}
                pageSize={5}
                columns={[
                  { header: 'Row', key: 'row' },
                  { header: 'Roll No.', key: 'roll_number', render: (r) => r.roll_number || '—' },
                  { header: 'Problems', key: 'messages', render: (r) => (r.messages || []).join('; ') },
                ]}
              />
            )}
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Rows with errors are skipped. Imported students must set a new password at first login.
            </div>
            <div>
              <Button loading={importing} disabled={!preview.valid_count} onClick={handleImport}>
                Import {preview.valid_count} valid student(s)
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {summary && (
        <Card>
          <CardContent style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
            <CheckCircle2 size={18} style={{ color: 'var(--color-green)' }} />
            <span>
              Imported <strong>{summary.imported}</strong> of {summary.total}
              {summary.failed ? ` · ${summary.failed} skipped (duplicate roll number or email)` : ''}
            </span>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
