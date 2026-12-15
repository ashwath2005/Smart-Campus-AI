import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { Button, DataTable, Input, Modal, PageHeader, Tabs } from '../../components/ui';

const TAB_ENDPOINTS = {
  students: '/admin/students',
  faculty: '/admin/faculty',
  departments: '/admin/departments',
  subjects: '/admin/subjects',
  sections: '/admin/sections',
  classrooms: '/admin/classrooms',
};

export function AdminCoreHubPage() {
  const [tab, setTab] = useState('students');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [codeInput, setCodeInput] = useState('');

  const load = async (activeTab = tab) => {
    setLoading(true);
    try {
      const res = await api.get(TAB_ENDPOINTS[activeTab]);
      const d = res.data;
      setRows(Array.isArray(d) ? d : d?.[activeTab] || d?.items || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(tab);
  }, [tab]);

  const handleDelete = async (id) => {
    try {
      await api.delete(`${TAB_ENDPOINTS[tab]}/${id}`);
      toast.success('Record removed');
      load(tab);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Delete failed');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload =
        tab === 'departments'
          ? { name: nameInput, code: codeInput }
          : tab === 'classrooms'
          ? { room_number: nameInput, building: codeInput || 'Main Block', capacity: 60 }
          : { name: nameInput, code: codeInput };
      await api.post(TAB_ENDPOINTS[tab], payload);
      toast.success('Created successfully');
      setOpen(false);
      setNameInput('');
      setCodeInput('');
      load(tab);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Creation failed');
    }
  };

  return (
    <div className="scme-page">
      <PageHeader
        title="Institutional Core Hub"
        subtitle="Master data management for students, faculty, departments, subjects, sections, and classrooms"
        actions={
          <>
            <Tabs
              tabs={[
                { id: 'students', label: 'Students' },
                { id: 'faculty', label: 'Faculty' },
                { id: 'departments', label: 'Departments' },
                { id: 'subjects', label: 'Subjects' },
                { id: 'sections', label: 'Sections' },
                { id: 'classrooms', label: 'Classrooms' },
              ]}
              activeTab={tab}
              onChange={setTab}
            />
            {(tab === 'departments' || tab === 'classrooms' || tab === 'subjects' || tab === 'sections') && (
              <Button size="sm" icon={<Plus size={14} />} onClick={() => setOpen(true)}>
                Add {tab.slice(0, -1)}
              </Button>
            )}
          </>
        }
      />

      <DataTable
        loading={loading}
        data={rows}
        columns={[
          { header: 'ID', key: 'id', render: (r) => <span className="scme-mono">#{r.id}</span> },
          {
            header: 'Name / Title',
            key: 'name',
            render: (r) => r.name || r.room_number || r.title || r.section_name || '—',
          },
          {
            header: 'Email / Code / Info',
            key: 'info',
            render: (r) => r.email || r.code || r.building || r.department || '—',
          },
          {
            header: 'Actions',
            key: 'actions',
            render: (r) => (
              <Button variant="ghost" size="icon" onClick={() => handleDelete(r.id)} title="Delete">
                <Trash2 size={14} style={{ color: 'var(--brand-red)' }} />
              </Button>
            ),
          },
        ]}
      />

      <Modal open={open} onClose={() => setOpen(false)} title={`Add ${tab.slice(0, -1)}`}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input
            label={tab === 'classrooms' ? 'Room Number' : 'Name'}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            required
          />
          <Input
            label={tab === 'classrooms' ? 'Building' : 'Code / Info'}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
