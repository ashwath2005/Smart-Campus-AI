import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api/client';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button, DataTable, Input, Modal, PageHeader, Select, Tabs } from '../../components/ui';

// `create` and `remove` list the roles the API accepts for that action.
const TABS = {
  students: { label: 'Students', one: 'student', create: [], remove: ['admin', 'hod'] },
  faculty: { label: 'Faculty', one: 'faculty member', create: [], remove: ['admin'] },
  departments: { label: 'Departments', one: 'department', create: ['admin'], remove: ['admin'] },
  subjects: { label: 'Subjects', one: 'subject', create: ['admin', 'hod'], remove: ['admin'] },
  sections: { label: 'Sections', one: 'section', create: ['admin'], remove: ['admin'] },
  classrooms: { label: 'Classrooms', one: 'classroom', create: ['admin'], remove: ['admin'] },
};

const ROOM_TYPES = [
  { value: 'THEORY', label: 'Theory' },
  { value: 'LAB', label: 'Lab' },
];
const DEPARTMENT = { name: 'department_id', label: 'Department', type: 'department' };
const SEMESTER = { name: 'semester', label: 'Semester', type: 'number', min: 1, max: 8, initial: '1' };

const FIELDS = {
  departments: [
    { name: 'name', label: 'Name', maxLength: 200 },
    { name: 'code', label: 'Code', maxLength: 20 },
  ],
  subjects: [
    { name: 'name', label: 'Name', maxLength: 200 },
    { name: 'code', label: 'Code', maxLength: 20 },
    DEPARTMENT,
    SEMESTER,
    { name: 'weekly_hours', label: 'Weekly Hours', type: 'number', min: 1, max: 20, initial: '4' },
    { name: 'is_lab', label: 'Type', options: ROOM_TYPES, initial: 'THEORY' },
  ],
  sections: [
    { name: 'section_name', label: 'Section Name', maxLength: 10 },
    DEPARTMENT,
    SEMESTER,
    { name: 'student_strength', label: 'Number of Students', type: 'number', min: 1, max: 500, initial: '60' },
  ],
  classrooms: [
    { name: 'room_number', label: 'Room Number', maxLength: 50 },
    { name: 'building', label: 'Building', maxLength: 100 },
    { name: 'floor', label: 'Floor', type: 'number', min: 0, max: 50, initial: '0' },
    { name: 'capacity', label: 'Capacity', type: 'number', min: 1, max: 1000, initial: '60' },
    { name: 'room_type', label: 'Type', options: ROOM_TYPES, initial: 'THEORY' },
  ],
};

const isPerson = (tab) => tab === 'students' || tab === 'faculty';
const titleOf = (r) => r.name || r.room_number || r.section_name || '—';
const infoOf = (tab, r) => {
  if (tab === 'sections') return `${r.department_code} · Semester ${r.semester}`;
  return r.email || r.code || r.building || '—';
};

function toPayload(tab, form) {
  const payload = {};
  for (const { name, type } of FIELDS[tab]) {
    payload[name] = type === 'number' || type === 'department' ? Number(form[name]) : form[name].trim();
  }
  if (tab === 'subjects') payload.is_lab = form.is_lab === 'LAB';
  return payload;
}

export function AdminCoreHubPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('students');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null while the Add dialog is closed
  const [departments, setDepartments] = useState([]);
  const [target, setTarget] = useState(null); // row waiting for a delete confirmation
  const [busy, setBusy] = useState(false);
  const latestLoad = useRef(0);

  const { one } = TABS[tab];
  const canCreate = TABS[tab].create.includes(user?.role);
  const canRemove = TABS[tab].remove.includes(user?.role);

  const load = async () => {
    // A slow answer for a tab already left must not fill this one: its ids would belong to other records.
    const id = ++latestLoad.current;
    setLoading(true);
    let next = [];
    try {
      const { data } = await api.get(`/admin/${tab}`);
      next = Array.isArray(data) ? data : data?.[tab] || [];
    } catch (err) {
      if (id === latestLoad.current) toast.error(err.response?.data?.detail || `Could not load ${tab}`);
    }
    if (id !== latestLoad.current) return;
    setRows(next);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [tab]);

  const changeTab = (next) => {
    if (next === tab) return;
    setRows([]);
    setLoading(true);
    setTab(next);
  };

  const openCreate = async () => {
    setForm(Object.fromEntries(FIELDS[tab].map((f) => [f.name, f.initial || ''])));
    if (!FIELDS[tab].includes(DEPARTMENT)) return;
    try {
      setDepartments((await api.get('/admin/departments')).data);
    } catch {
      toast.error('Could not load departments');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/admin/${tab}`, toPayload(tab, form));
      toast.success(`${titleOf(form)} added`);
      setForm(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Creation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      await api.delete(`/admin/${tab}/${target.id}`);
      toast.success(`${titleOf(target)} ${isPerson(tab) ? 'marked inactive' : 'deleted'}`);
      setTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  const renderField = ({ name, label, type = 'text', options, initial, ...limits }) => {
    const field = {
      key: name,
      label,
      value: form[name],
      onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })),
      required: true,
    };
    if (type === 'department') {
      return (
        <Select {...field}>
          <option value="">Select a department</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
          ))}
        </Select>
      );
    }
    if (options) return <Select {...field} options={options} />;
    // The pattern refuses a value made only of spaces, which `required` would accept.
    return <Input {...field} type={type} {...limits} {...(type === 'text' && { pattern: '.*\\S.*' })} />;
  };

  const removeLabel = isPerson(tab) ? 'Mark inactive' : 'Delete';

  const columns = [
    { header: 'ID', key: 'id', render: (r) => <span className="scme-mono">#{r.id}</span> },
    {
      header: 'Name / Title',
      key: 'name',
      render: (r) =>
        r.custom_status === 'Inactive' ? (
          <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            {titleOf(r)} <Badge>Inactive</Badge>
          </span>
        ) : (
          titleOf(r)
        ),
    },
    { header: 'Email / Code / Info', key: 'info', render: (r) => infoOf(tab, r) },
  ];
  if (canRemove) {
    columns.push({
      header: 'Actions',
      key: 'actions',
      render: (r) =>
        r.custom_status === 'Inactive' ? (
          '—'
        ) : (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTarget(r)}
            title={removeLabel}
            aria-label={`${removeLabel}: ${titleOf(r)}`}
          >
            {isPerson(tab) ? (
              <UserX size={14} style={{ color: 'var(--brand-red)' }} />
            ) : (
              <Trash2 size={14} style={{ color: 'var(--brand-red)' }} />
            )}
          </Button>
        ),
    });
  }

  return (
    <div className="scme-page">
      <PageHeader
        title="Institutional Core Hub"
        subtitle="Master data management for students, faculty, departments, subjects, sections, and classrooms"
        actions={
          <>
            <Tabs
              tabs={Object.entries(TABS).map(([id, { label }]) => ({ id, label }))}
              activeTab={tab}
              onChange={changeTab}
            />
            {canCreate && (
              <Button size="sm" icon={<Plus size={14} />} onClick={openCreate}>
                Add {one}
              </Button>
            )}
          </>
        }
      />

      <DataTable key={tab} loading={loading} data={rows} columns={columns} />

      <Modal open={!!form} onClose={() => !busy && setForm(null)} title={`Add ${one}`}>
        {form && (
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {FIELDS[tab].map(renderField)}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button variant="outline" disabled={busy} onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" loading={busy}>Save</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={!!target}
        onClose={() => !busy && setTarget(null)}
        title={isPerson(tab) ? `Mark ${one} inactive?` : `Delete ${one}?`}
        footer={
          <>
            <Button variant="outline" disabled={busy} onClick={() => setTarget(null)}>Cancel</Button>
            <Button variant="danger" loading={busy} onClick={handleRemove}>{removeLabel}</Button>
          </>
        }
      >
        {target && (
          <p>
            <strong>{titleOf(target)}</strong> ({infoOf(tab, target)}){' '}
            {isPerson(tab)
              ? 'will be marked inactive. The record is kept and the account can still sign in.'
              : 'will be deleted. This cannot be undone.'}
          </p>
        )}
      </Modal>
    </div>
  );
}
