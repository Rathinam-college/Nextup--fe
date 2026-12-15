import React, { useState, useEffect, useRef } from 'react';
import { Department, User, Role, Priority } from '../types';
import { api } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { buildGmDirectiveMetadata, GmDirectiveChannel } from '../utils/gmDirectiveUtils';
import { X, Plus, AlertCircle, Calendar, Clock, Mail, ShieldAlert, CheckCircle2, UserCheck, Wrench, AlertTriangle, Camera, Star, ShieldCheck, Trash2, UserPlus, Users, Video, Link as LinkIcon, PhoneCall } from 'lucide-react';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
  departments: Department[];
  currentUserRole?: Role;
  currentUserDeptId?: number | null;
  currentUserId?: number | null;
  currentUserName?: string;
  initialDeptId?: number | null;
  initialIsIssue?: boolean;
  initialIsGmOwnTask?: boolean;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  departments,
  currentUserRole,
  currentUserDeptId,
  currentUserId,
  currentUserName,
  initialDeptId,
  initialIsIssue = false,
  initialIsGmOwnTask = false,
}) => {
  const { t, isTamil } = useLanguage();
  const isDeptManager = currentUserRole === 'DEPT_MANAGER';
  const isStaff = currentUserRole === 'STAFF';
  const isGM = currentUserRole === 'GENERAL_MANAGER' || currentUserRole === 'SUPER_ADMIN';
  const isRestrictedDept = isDeptManager || isStaff;

  const [itemType, setItemType] = useState<'TASK' | 'ISSUE' | 'GM_TASK' | 'MEETING'>(
    initialIsIssue ? 'ISSUE' : (initialIsGmOwnTask ? 'GM_TASK' : 'TASK')
  );

  // GM Directive / Delegated by Channel (Phone, Email, In-Person, Message, Direct)
  const [directiveChannel, setDirectiveChannel] = useState<GmDirectiveChannel>(isGM ? 'DIRECT' : 'PHONE');
  const [directiveNotes, setDirectiveNotes] = useState<string>('');

  // Meeting & Google Calendar Schedule state
  const [meetingDate, setMeetingDate] = useState<string>('');
  const [meetingTime, setMeetingTime] = useState<string>('10:00');
  const [meetingDuration, setMeetingDuration] = useState<number>(45);
  const [meetingLink, setMeetingLink] = useState<string>('');
  const [meetingLocation, setMeetingLocation] = useState<string>('Google Meet');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    department: '',
    assigned_to: '',
    priority: 'MEDIUM' as Priority,
    due_date: '',
  });

  // Multiple Department & Staff Assignment state
  const [assignments, setAssignments] = useState<Array<{ id: string; department: string; assigned_to: string }>>([
    { id: '1', department: '', assigned_to: '' },
  ]);
  const [staffCache, setStaffCache] = useState<Record<number, User[]>>({});
  const [loadingStaffMap, setLoadingStaffMap] = useState<Record<number, boolean>>({});

  const [attachmentImage, setAttachmentImage] = useState<string>('');
  const [attachedDocName, setAttachedDocName] = useState<string>('');
  const [departmentStaff, setDepartmentStaff] = useState<User[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const selectedStaff = (staffCache[Number(assignments[0]?.department)] || departmentStaff).find(
    (s) => s.id === Number(assignments[0]?.assigned_to)
  );

  // Determine active department object
  const activeDept = departments.find((d) => String(d.id) === String(formData.department)) ||
    (isRestrictedDept && currentUserDeptId ? departments.find((d) => d.id === currentUserDeptId) : departments[0]);

  const prevIsOpenRef = useRef(false);

  // Initialize form strictly when modal opens (not on subsequent background prop/department updates)
  useEffect(() => {
    if (!isOpen) {
      prevIsOpenRef.current = false;
      return;
    }

    if (!prevIsOpenRef.current && isOpen) {
      prevIsOpenRef.current = true;
      setError(null);
      setSuccessNotice(null);
      setAttachmentImage('');
      setAttachedDocName('');
      setDirectiveChannel(isGM ? 'DIRECT' : 'PHONE');
      setDirectiveNotes('');

      const targetType: 'TASK' | 'ISSUE' | 'GM_TASK' = initialIsIssue
        ? 'ISSUE'
        : (initialIsGmOwnTask ? 'GM_TASK' : 'TASK');
      setItemType(targetType);

      // Target department priority:
      // If GM own task: check if General Management (code 'GM') exists
      const gmDept = departments.find((d) => d.code === 'GM' || d.name.toLowerCase().includes('general management'));
      let targetDeptId: string | number = '';
      if (targetType === 'GM_TASK' && gmDept) {
        targetDeptId = gmDept.id;
      } else if (isRestrictedDept && currentUserDeptId) {
        targetDeptId = currentUserDeptId;
      } else if (initialDeptId) {
        targetDeptId = initialDeptId;
      } else if (departments.length > 0) {
        targetDeptId = departments[0].id;
      }

      const targetDeptStr = String(targetDeptId);
      const targetAssignedToStr = (targetType === 'GM_TASK' && currentUserId) ? String(currentUserId) : '';

      setFormData({
        title: targetType === 'ISSUE' ? '[ISSUE] ' : '',
        description: '',
        department: targetDeptStr,
        assigned_to: targetAssignedToStr,
        priority: targetType === 'ISSUE' || targetType === 'GM_TASK' ? 'HIGH' : 'MEDIUM',
        due_date: '',
      });

      setAssignments([
        { id: '1', department: targetDeptStr, assigned_to: targetAssignedToStr },
      ]);

      if (targetDeptId) {
        loadDepartmentStaff(Number(targetDeptId));
        loadStaffForDept(Number(targetDeptId));
      }
    }
  }, [isOpen, departments, currentUserRole, currentUserDeptId, initialDeptId, initialIsIssue, initialIsGmOwnTask, currentUserId]);

  // Load staff for specific department and cache it
  const loadStaffForDept = async (deptId: number) => {
    if (!deptId) return [];
    if (staffCache[deptId]) return staffCache[deptId];
    setLoadingStaffMap((prev) => ({ ...prev, [deptId]: true }));
    try {
      const users = await api.getUsers({ department: deptId });
      const activeUsers = users.filter((u) => u.is_active !== false);
      setStaffCache((prev) => ({ ...prev, [deptId]: activeUsers }));
      return activeUsers;
    } catch (err) {
      console.error('Failed to load department staff for dept', deptId, err);
      return [];
    } finally {
      setLoadingStaffMap((prev) => ({ ...prev, [deptId]: false }));
    }
  };

  const handleAddAssignment = () => {
    const defaultDept = assignments[0]?.department || (departments[0] ? String(departments[0].id) : '');
    const newTarget = {
      id: String(Date.now() + Math.random()),
      department: defaultDept,
      assigned_to: '',
    };
    setAssignments((prev) => [...prev, newTarget]);
    if (defaultDept) {
      loadStaffForDept(Number(defaultDept));
    }
  };

  const handleRemoveAssignment = (index: number) => {
    if (assignments.length <= 1) return;
    setAssignments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAssignmentDeptChange = (index: number, newDeptId: string) => {
    setAssignments((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], department: newDeptId, assigned_to: '' };
      return next;
    });
    if (index === 0) {
      setFormData((prev) => ({ ...prev, department: newDeptId, assigned_to: '' }));
      if (newDeptId) {
        loadDepartmentStaff(Number(newDeptId));
      }
    }
    if (newDeptId) {
      loadStaffForDept(Number(newDeptId));
    }
  };

  const handleAssignmentStaffChange = (index: number, newStaffId: string) => {
    setAssignments((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], assigned_to: newStaffId };
      // Prevent duplicate staff across multiple targets: clear from any other target
      if (newStaffId) {
        for (let i = 0; i < next.length; i++) {
          if (i !== index && next[i].assigned_to === newStaffId) {
            next[i] = { ...next[i], assigned_to: '' };
          }
        }
      }
      return next;
    });
    if (index === 0) {
      setFormData((prev) => ({ ...prev, assigned_to: newStaffId }));
    }
  };

  // Load staff for specific department
  const loadDepartmentStaff = async (deptId: number) => {
    setLoadingStaff(true);
    try {
      const users = await api.getUsers({ department: deptId });
      const activeUsers = users.filter((u) => u.is_active !== false);
      setDepartmentStaff(activeUsers);
      setStaffCache((prev) => ({ ...prev, [deptId]: activeUsers }));
    } catch (err) {
      console.error('Failed to load department staff:', err);
    } finally {
      setLoadingStaff(false);
    }
  };

  // Switch type mode
  const handleTypeChange = (type: 'TASK' | 'ISSUE' | 'GM_TASK' | 'MEETING') => {
    setItemType(type);
    if (type === 'MEETING') {
      const today = new Date().toISOString().split('T')[0];
      setMeetingDate(today);
      if (!meetingLink) {
        setMeetingLink('https://meet.google.com/new');
      }
      setFormData((prev) => ({
        ...prev,
        title: prev.title.replace(/^(\[ISSUE\]|\[MEETING\])\s*/i, '').trim()
          ? `[MEETING] ${prev.title.replace(/^(\[ISSUE\]|\[MEETING\])\s*/i, '').trim()}`
          : '[MEETING] ',
        priority: 'HIGH',
        due_date: prev.due_date || today,
      }));
    } else if (type === 'ISSUE') {
      if (!formData.title.startsWith('[ISSUE]')) {
        setFormData((prev) => ({
          ...prev,
          title: prev.title.replace(/^(\[ISSUE\]|\[MEETING\])\s*/i, '').trim()
            ? `[ISSUE] ${prev.title.replace(/^(\[ISSUE\]|\[MEETING\])\s*/i, '').trim()}`
            : '[ISSUE] ',
          priority: prev.priority === 'LOW' || prev.priority === 'MEDIUM' ? 'HIGH' : prev.priority,
        }));
      }
    } else if (type === 'GM_TASK') {
      const gmDept = departments.find((d) => d.code === 'GM' || d.name.toLowerCase().includes('general management'));
      setFormData((prev) => ({
        ...prev,
        title: prev.title.replace(/^(\[ISSUE\]|\[MEETING\])\s*/i, '').trim(),
        department: gmDept ? String(gmDept.id) : prev.department,
        assigned_to: currentUserId ? String(currentUserId) : prev.assigned_to,
        priority: 'HIGH',
      }));
      if (gmDept) {
        loadDepartmentStaff(gmDept.id);
      }
    } else {
      // Standard Task
      setFormData((prev) => ({
        ...prev,
        title: prev.title.replace(/^(\[ISSUE\]|\[MEETING\])\s*/i, '').trim(),
      }));
    }
  };

  // Handle department change in dropdown
  const handleDepartmentChange = (deptIdStr: string) => {
    setFormData((prev) => ({ ...prev, department: deptIdStr, assigned_to: '' }));
    if (deptIdStr) {
      loadDepartmentStaff(Number(deptIdStr));
    } else {
      setDepartmentStaff([]);
    }
  };

  if (!isOpen) return null;

  const setQuickDeadline = (daysFromNow: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysFromNow);
    const isoDate = d.toISOString().split('T')[0];
    setFormData((prev) => ({ ...prev, due_date: isoDate }));
  };

  const getTimelineSummary = (dateStr: string) => {
    if (!dateStr) return null;
    const target = new Date(dateStr + 'T00:00:00');
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const diffDays = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { label: `Overdue by ${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? '' : 's'}`, tagClass: 'tag-red' };
    if (diffDays === 0) return { label: 'Due Today', tagClass: 'tag-yellow' };
    if (diffDays === 1) return { label: 'Due Tomorrow', tagClass: 'tag-orange' };
    return { label: `${diffDays} days remaining`, tagClass: 'tag-blue' };
  };

  const timelineSummary = getTimelineSummary(formData.due_date);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    setLoading(true);

    try {
      let finalTitle = formData.title.trim();
      if (itemType === 'ISSUE' && !finalTitle.toUpperCase().startsWith('[ISSUE]')) {
        finalTitle = `[ISSUE] ${finalTitle}`;
      } else if (itemType === 'MEETING' && !finalTitle.toUpperCase().startsWith('[MEETING]')) {
        finalTitle = `[MEETING] ${finalTitle}`;
      }

      const validAssignments = assignments.filter((a) => a.department);
      if (validAssignments.length === 0) {
        setError('Please select at least one department.');
        setLoading(false);
        return;
      }

      // If multiple people/departments are assigned, compile full team details and embed into task description
      let finalDescription = formData.description.trim();
      if (validAssignments.length > 1) {
        const teamInfo = validAssignments.map((target, idx) => {
          const deptObj = departments.find((d) => String(d.id) === String(target.department));
          const deptName = deptObj ? deptObj.name : `Dept #${target.department}`;
          const deptCode = deptObj ? deptObj.code : '';
          const staffObj = (staffCache[Number(target.department)] || departmentStaff).find(
            (s) => String(s.id) === String(target.assigned_to)
          );
          const staffName = staffObj ? staffObj.full_name || staffObj.username : 'Unassigned (Queue)';
          const staffEmail = staffObj?.email || '';
          const assignedNum = target.assigned_to ? Number(target.assigned_to) : null;
          const deptNum = target.department ? Number(target.department) : null;
          return {
            index: idx + 1,
            deptName,
            deptCode,
            departmentId: deptNum ?? target.department,
            staffName,
            staffEmail,
            staffId: assignedNum ?? target.assigned_to,
            assignedToId: assignedNum ?? target.assigned_to,
          };
        });

        const teamText = teamInfo
          .map((t) => `• [${t.deptName}${t.deptCode ? ` - ${t.deptCode}` : ''}] : ${t.staffName}${t.staffEmail ? ` (${t.staffEmail})` : ''}`)
          .join('\n');
        const metadataJson = JSON.stringify(teamInfo);

        finalDescription = finalDescription
          ? `${finalDescription}\n\n📋 Co-Assigned Departments & Staff Members:\n${teamText}\n<!-- CO_ASSIGN_TEAM:${metadataJson} -->`
          : `📋 Co-Assigned Departments & Staff Members:\n${teamText}\n<!-- CO_ASSIGN_TEAM:${metadataJson} -->`;
      }

      // If Meeting mode, compile meeting schedule & Google Calendar metadata
      if (itemType === 'MEETING') {
        const targetDate = meetingDate || formData.due_date || new Date().toISOString().split('T')[0];
        const startIso = `${targetDate}T${meetingTime || '10:00'}:00`;
        const startDt = new Date(startIso);
        const durationMins = Number(meetingDuration) || 45;
        const endDt = new Date(startDt.getTime() + durationMins * 60 * 1000);
        const endIso = !isNaN(endDt.getTime()) ? endDt.toISOString().slice(0, 19) : `${targetDate}T11:00:00`;

        const meetingAttendees = validAssignments.map((target) => {
          const deptObj = departments.find((d) => String(d.id) === String(target.department));
          const staffObj = (staffCache[Number(target.department)] || departmentStaff).find(
            (s) => String(s.id) === String(target.assigned_to)
          );
          return {
            id: target.assigned_to ? Number(target.assigned_to) : target.assigned_to,
            name: staffObj ? staffObj.full_name || staffObj.username : 'Team Member',
            email: staffObj?.email || '',
            deptName: deptObj ? deptObj.name : '',
          };
        });

        const meetingMeta = {
          isMeeting: true,
          meetingTime: startIso,
          meetingEndTime: endIso,
          meetingLink: meetingLink.trim() || 'https://meet.google.com/new',
          location: meetingLocation.trim() || 'Google Meet',
          attendees: meetingAttendees,
        };

        const meetingJson = JSON.stringify(meetingMeta);
        const meetingSummaryHeader = `📅 Scheduled Meeting: ${targetDate} at ${meetingTime || '10:00 AM'} (${durationMins} mins)\n📍 Location / Mode: ${meetingLocation || 'Google Meet'}${meetingLink ? `\n📹 Google Meet: ${meetingLink}` : ''}`;

        finalDescription = finalDescription
          ? `${finalDescription}\n\n${meetingSummaryHeader}\n<!-- MEETING_DATA:${meetingJson} -->`
          : `${meetingSummaryHeader}\n<!-- MEETING_DATA:${meetingJson} -->`;

        if (!formData.due_date) {
          formData.due_date = targetDate;
        }
      }

      // Embed GM directive metadata tag if assigned by GM
      if (directiveChannel !== 'NONE' && itemType !== 'GM_TASK') {
        const directiveMeta = buildGmDirectiveMetadata(directiveChannel, directiveNotes);
        finalDescription = `${directiveMeta}${finalDescription}`;
      }

      // Create EXACTLY ONE unified task with the primary department and primary assignee
      const primaryTarget = validAssignments[0];
      const isGmOwn =
        itemType === 'GM_TASK' ||
        (isGM && validAssignments.length === 1 && primaryTarget.assigned_to === String(currentUserId));

      const payload: any = {
        title: finalTitle,
        description: finalDescription,
        department: Number(primaryTarget.department),
        priority: formData.priority,
        assigned_to: primaryTarget.assigned_to ? Number(primaryTarget.assigned_to) : null,
        due_date: formData.due_date || null,
        attachment_image: attachmentImage || '',
        is_gm_own_task: isGmOwn,
        assigned_by_gm: directiveChannel !== 'NONE',
        gm_directive_channel: directiveChannel,
        gm_directive_notes: directiveNotes,
      };

      const res = await api.createTask(payload);

      // Automatically dispatch email notification to assigned staff at creation time
      if (res && res.id && !isGmOwn) {
        if (itemType === 'MEETING') {
          api.sendMeetingReminder(res.id).catch((err) => {
            console.log('[CreateTaskModal] Auto-send meeting invitation notice:', err);
          });
        } else {
          api.sendTaskAssignmentEmail(res.id).catch((err) => {
            console.log('[CreateTaskModal] Auto-send email at creation notice:', err);
          });
        }
      }

      // If additional staff members were co-assigned, post an audit record to the task's activity log
      if (validAssignments.length > 1) {
        try {
          const otherCoAssigned = validAssignments.slice(1).map((t) => {
            const deptObj = departments.find((d) => String(d.id) === String(t.department));
            const staffObj = (staffCache[Number(t.department)] || departmentStaff).find(
              (s) => String(s.id) === String(t.assigned_to)
            );
            return `${staffObj ? staffObj.full_name || staffObj.username : 'Unassigned'} (${deptObj ? deptObj.name : 'Dept'})`;
          }).join(', ');
          await api.addComment(res.id, `Multi-assignment: Co-assigned to ${otherCoAssigned}.`);
        } catch {}
      }

      if (validAssignments.length > 1) {
        const teamTextSummary = validAssignments.map((t) => {
          const deptObj = departments.find((d) => String(d.id) === String(t.department));
          const staffObj = (staffCache[Number(t.department)] || departmentStaff).find(
            (s) => String(s.id) === String(t.assigned_to)
          );
          return `${staffObj ? staffObj.full_name || staffObj.username : 'Unassigned'} (${deptObj ? deptObj.name : 'Dept'})`;
        }).join(', ');
        setSuccessNotice(`✅ 1 Task created! Assigned to team: ${teamTextSummary}.`);
      } else if (itemType === 'GM_TASK' || (isGM && validAssignments[0]?.assigned_to === String(currentUserId))) {
        setSuccessNotice(`🔒 GM Personal Task created! Strictly private — will not be shown to any staff or department managers.`);
      } else if (itemType === 'ISSUE') {
        setSuccessNotice(`🚨 Department Issue logged successfully! Manager and staff in ${activeDept?.name || 'department'} have been alerted.`);
      } else {
        const firstStaff = (staffCache[Number(validAssignments[0].department)] || departmentStaff).find(
          (s) => s.id === Number(validAssignments[0].assigned_to)
        );
        if (firstStaff) {
          setSuccessNotice(`✅ Task created! Assignment email dispatched to ${firstStaff.full_name} (${firstStaff.email}).`);
        } else {
          setSuccessNotice(`✅ Task created in department queue!`);
        }
      }

      setTimeout(() => {
        onCreated();
        onClose();
        setSuccessNotice(null);
      }, 1200);
    } catch (err: any) {
      setError(err.message || 'Failed to create department item.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="notion-modal-overlay" onClick={onClose}>
      <div className="notion-modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '620px', borderRadius: '18px' }}>
        {/* Header */}
        <div
          style={{
            padding: '16px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--notion-border)',
            background: 'var(--notion-card)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: itemType === 'ISSUE'
                ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.15), rgba(225, 29, 72, 0.2))'
                : 'linear-gradient(135deg, rgba(37, 99, 235, 0.15), rgba(99, 102, 241, 0.2))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
            }}>
              {itemType === 'ISSUE' ? '🚨' : '📋'}
            </div>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--notion-text)', letterSpacing: '-0.01em', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>
                  {itemType === 'ISSUE'
                    ? (isTamil ? 'பிரச்சனை / புகார் பதிவு செய்' : 'Report Problem / Issue')
                    : (isTamil ? 'புதிய பணி உருவாக்கு' : 'Create New Task')}
                </span>
                {activeDept && (
                  <span
                    className="notion-tag tag-purple"
                    style={{ fontSize: '11px', fontFamily: 'JetBrains Mono', padding: '1px 8px', borderRadius: '6px', fontWeight: 700 }}
                  >
                    {activeDept.code}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--notion-text-dim)' }}>
                {itemType === 'ISSUE'
                  ? (isTamil ? 'அவசர சிக்கல்களைப் பதிவு செய்து மேலாளருக்கு அறிவிக்கவும்' : 'Report urgent problems so managers can resolve them quickly')
                  : (isTamil ? 'பணியாளருக்கு புதிய வேலை மற்றும் முடிக்க வேண்டிய நாளை ஒதுக்குங்கள்' : 'Assign task details and due date to staff')}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="notion-btn"
            style={{ padding: '6px', borderRadius: '8px', color: 'var(--notion-text-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Item Type Switcher Tabs */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid var(--notion-border-subtle)',
            background: 'var(--notion-hover)',
            padding: '6px 16px',
            gap: '8px',
          }}
        >
          <button
            type="button"
            onClick={() => handleTypeChange('TASK')}
            className="notion-btn"
            style={{
              fontSize: '12.5px',
              padding: '6px 14px',
              borderRadius: '8px',
              background: itemType === 'TASK' ? 'var(--notion-card)' : 'transparent',
              fontWeight: itemType === 'TASK' ? 700 : 500,
              color: itemType === 'TASK' ? 'var(--notion-text)' : 'var(--notion-text-dim)',
              border: itemType === 'TASK' ? '1px solid var(--notion-border)' : '1px solid transparent',
              boxShadow: itemType === 'TASK' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
              gap: '6px',
            }}
          >
            <span>📋</span>
            <span>{isTamil ? 'சாதாரண பணி' : 'Normal Task'}</span>
          </button>

          {isGM && (
            <button
              type="button"
              onClick={() => handleTypeChange('GM_TASK')}
              className="notion-btn"
              style={{
                fontSize: '12.5px',
                padding: '6px 14px',
                borderRadius: '8px',
                background: itemType === 'GM_TASK' ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                fontWeight: itemType === 'GM_TASK' ? 700 : 500,
                color: itemType === 'GM_TASK' ? '#d97706' : 'var(--notion-text-dim)',
                border: itemType === 'GM_TASK' ? '1px solid rgba(245, 158, 11, 0.4)' : '1px solid transparent',
                boxShadow: itemType === 'GM_TASK' ? '0 1px 4px rgba(245, 158, 11, 0.1)' : 'none',
                gap: '6px',
              }}
            >
              <span>⭐</span>
              <span>{isTamil ? 'சொந்த பணி' : 'My Own Task'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleTypeChange('ISSUE')}
            className="notion-btn"
            style={{
              fontSize: '12.5px',
              padding: '6px 14px',
              borderRadius: '8px',
              background: itemType === 'ISSUE' ? 'rgba(239, 68, 68, 0.12)' : 'transparent',
              fontWeight: itemType === 'ISSUE' ? 700 : 500,
              color: itemType === 'ISSUE' ? '#ef4444' : 'var(--notion-text-dim)',
              border: itemType === 'ISSUE' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid transparent',
              boxShadow: itemType === 'ISSUE' ? '0 1px 4px rgba(239, 68, 68, 0.1)' : 'none',
              gap: '6px',
            }}
          >
            <span>🚨</span>
            <span>{isTamil ? 'புகார் / பிரச்சனை' : 'Report Problem'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleTypeChange('MEETING')}
            className="notion-btn"
            style={{
              fontSize: '12.5px',
              padding: '6px 14px',
              borderRadius: '8px',
              background: itemType === 'MEETING' ? 'rgba(79, 70, 229, 0.15)' : 'transparent',
              fontWeight: itemType === 'MEETING' ? 700 : 500,
              color: itemType === 'MEETING' ? '#4f46e5' : 'var(--notion-text-dim)',
              border: itemType === 'MEETING' ? '1px solid rgba(79, 70, 229, 0.4)' : '1px solid transparent',
              boxShadow: itemType === 'MEETING' ? '0 1px 4px rgba(79, 70, 229, 0.1)' : 'none',
              gap: '6px',
            }}
          >
            <span>📅</span>
            <span>{isTamil ? 'கூட்டம் / ஆலோசனை' : 'Meeting'}</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
            {successNotice && (
              <div
                className="notion-callout"
                style={{
                  marginBottom: '16px',
                  background: 'rgba(15, 123, 108, 0.15)',
                  border: '1px solid #0f7b6c',
                  color: '#0f7b6c',
                  fontWeight: 600,
                  fontSize: '13px',
                }}
              >
                <span>{successNotice}</span>
              </div>
            )}
            {error && (
              <div className="notion-callout notion-callout-danger" style={{ marginBottom: '16px' }}>
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            {/* Department Isolation Banner for Staff */}
            {isStaff && activeDept && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  background: 'rgba(15, 123, 108, 0.08)',
                  border: '1px solid rgba(15, 123, 108, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: 'var(--notion-text)',
                }}
              >
                <UserCheck size={14} style={{ color: '#0f7b6c', flexShrink: 0 }} />
                <span>
                  Reporting for <strong>{activeDept.name}</strong> ({activeDept.code}). Automatically routed to your department team.
                </span>
              </div>
            )}

            {/* Issue Notice Banner */}
            {itemType === 'ISSUE' && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  background: 'rgba(225, 29, 72, 0.08)',
                  border: '1px solid rgba(225, 29, 72, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: '#e11d48',
                }}
              >
                <AlertTriangle size={14} style={{ flexShrink: 0 }} />
                <span>
                  <strong>Department Issue Ticket:</strong> Submitting will record this incident in the department queue and notify the Department Manager and GM.
                </span>
              </div>
            )}

            {/* GM Own Task Banner */}
            {itemType === 'GM_TASK' && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '10px 14px',
                  borderRadius: '6px',
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: '12.5px',
                  color: '#92400e',
                }}
              >
                <ShieldCheck size={16} style={{ color: '#d97706', flexShrink: 0 }} />
                <div>
                  <strong>General Manager Executive Deliverable:</strong> This task is assigned directly to you and tracked under your personal executive desk.
                </div>
              </div>
            )}

            {/* Meeting & Google Calendar Notice Banner */}
            {itemType === 'MEETING' && (
              <div
                style={{
                  marginBottom: '16px',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.08), rgba(14, 165, 233, 0.08))',
                  border: '1px solid rgba(79, 70, 229, 0.25)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  fontSize: '12.5px',
                  color: 'var(--notion-text)',
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: '#4f46e5',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '2px',
                  }}
                >
                  <Calendar size={17} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, color: '#4f46e5', marginBottom: '2px' }}>
                    Google Calendar & Meeting Integration
                  </div>
                  <div style={{ color: 'var(--notion-text-muted)', lineHeight: 1.5 }}>
                    Schedule a coordinated meeting with staff. NextUp will generate a 1-click <strong>Add to Google Calendar</strong> link and automatically dispatch email invitations with your Google Meet URL and timeline reminders.
                  </div>
                </div>
              </div>
            )}

            {/* GM Directive & Task Origin Section */}
            {itemType !== 'GM_TASK' && (
              <div
                style={{
                  marginBottom: '16px',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: 'var(--notion-item-bg)',
                  border: '1px solid var(--notion-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={15} style={{ color: '#8b5cf6' }} />
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--notion-text)' }}>
                      Task Directive / Assigned By
                    </span>
                    <span style={{ fontSize: '10px', padding: '1px 7px', borderRadius: '999px', background: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6', fontWeight: 700 }}>
                      GM Authority
                    </span>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--notion-text-dim)' }}>
                    {isStaff ? 'How did the GM communicate this task?' : 'Initiation channel'}
                  </span>
                </div>

                {/* Directive Channel Buttons */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '6px', marginBottom: '8px' }}>
                  {[
                    { key: 'PHONE', label: 'Phone Call', icon: '📞', desc: 'GM gave via call' },
                    { key: 'EMAIL', label: 'Email Shared', icon: '📧', desc: 'GM sent via mail' },
                    { key: 'IN_PERSON', label: 'In-Person / Verbal', icon: '🗣️', desc: 'GM shared in person' },
                    { key: 'MESSAGE', label: 'Message / Chat', icon: '💬', desc: 'GM sent in chat' },
                    ...(isGM ? [{ key: 'DIRECT', label: 'Direct GM Order', icon: '🏛️', desc: 'Executive order' }] : []),
                    { key: 'NONE', label: 'Internal / Self', icon: '👤', desc: 'Dept / Self task' },
                  ].map((item) => {
                    const isSelected = directiveChannel === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setDirectiveChannel(item.key as any)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          border: isSelected ? '1.5px solid #8b5cf6' : '1px solid var(--notion-border)',
                          background: isSelected ? 'rgba(139, 92, 246, 0.12)' : 'var(--notion-card)',
                          color: isSelected ? '#8b5cf6' : 'var(--notion-text)',
                          cursor: 'pointer',
                          fontWeight: isSelected ? 700 : 500,
                          transition: 'all 0.12s ease',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ fontSize: '13px' }}>{item.icon}</span>
                        <div style={{ overflow: 'hidden' }}>
                          <div style={{ fontSize: '11px', lineHeight: 1.2, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{item.label}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Directive Context Banner & Optional Note */}
                {directiveChannel !== 'NONE' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '6px 10px', borderRadius: '6px', background: 'rgba(139, 92, 246, 0.08)', border: '1px solid rgba(139, 92, 246, 0.25)', fontSize: '11.5px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#7c3aed', fontWeight: 600 }}>
                        <span>🏛️</span>
                        <span>
                          <strong>Assigned by:</strong> General Manager ({
                            directiveChannel === 'PHONE' ? 'Phone Call' :
                            directiveChannel === 'EMAIL' ? 'Email' :
                            directiveChannel === 'IN_PERSON' ? 'In-Person / Verbal' :
                            directiveChannel === 'MESSAGE' ? 'WhatsApp / Message' : 'Direct Order'
                          }) · <strong>Created by:</strong> {currentUserName || 'You'}
                        </span>
                      </div>
                      <span style={{ fontSize: '10.5px', color: '#6d28d9', fontStyle: 'italic' }}>
                        Queued for GM review &amp; verification
                      </span>
                    </div>

                    <input
                      type="text"
                      className="notion-input"
                      placeholder="Optional GM instruction reference (e.g. Discussed in morning call, As per mail sent today)..."
                      value={directiveNotes}
                      onChange={(e) => setDirectiveNotes(e.target.value)}
                      style={{ fontSize: '11.5px', padding: '5px 10px' }}
                    />
                  </div>
                ) : (
                  <div style={{ padding: '4px 8px', fontSize: '11px', color: 'var(--notion-text-dim)' }}>
                    Standard internal deliverable created within department.
                  </div>
                )}
              </div>
            )}

            {/* Title Field */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--notion-text-dim)', marginBottom: '5px' }}>
                {itemType === 'ISSUE'
                  ? (isTamil ? 'பிரச்சனையின் தலைப்பு' : 'Problem Title')
                  : itemType === 'MEETING'
                  ? (isTamil ? 'கூட்டத்தின் தலைப்பு' : 'Meeting Title / Subject')
                  : t('taskTitle')}
              </label>
              <input
                type="text"
                required
                autoFocus
                className="notion-input"
                placeholder={
                  itemType === 'ISSUE'
                    ? (isTamil ? '[புகார்] எ.கா: இணையம் / கணினி வேலை செய்யவில்லை...' : '[ISSUE] e.g. Network switch failure in CCTV rack')
                    : itemType === 'MEETING'
                    ? (isTamil ? '[MEETING] எ.கா: வாராந்திர துறை ஆய்வு கூட்டம்...' : '[MEETING] e.g. Weekly Coordination & Operations Sync')
                    : (isTamil ? 'என்ன வேலை செய்ய வேண்டும்? (எ.கா: மாதாந்திர அறிக்கை தயாரித்தல்)...' : 'What needs to be done? (e.g. Prepare monthly budget report)...')
                }
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                style={{ fontSize: '14px', fontWeight: 600 }}
              />
            </div>

            {/* Meeting Specific Schedule Form */}
            {itemType === 'MEETING' && (
              <div
                style={{
                  marginBottom: '18px',
                  padding: '16px',
                  borderRadius: '10px',
                  background: 'var(--notion-item-bg)',
                  border: '1px solid var(--notion-border)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: '14px',
                }}
              >
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--notion-text-muted)', marginBottom: '5px' }}>
                    📅 Meeting Date
                  </label>
                  <input
                    type="date"
                    required
                    className="notion-input"
                    value={meetingDate}
                    onChange={(e) => {
                      setMeetingDate(e.target.value);
                      setFormData({ ...formData, due_date: e.target.value });
                    }}
                    style={{ width: '100%', fontSize: '13px' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--notion-text-muted)', marginBottom: '5px' }}>
                    ⏰ Start Time
                  </label>
                  <input
                    type="time"
                    required
                    className="notion-input"
                    value={meetingTime}
                    onChange={(e) => setMeetingTime(e.target.value)}
                    style={{ width: '100%', fontSize: '13px' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--notion-text-muted)', marginBottom: '5px' }}>
                    ⏱️ Duration
                  </label>
                  <select
                    className="notion-input"
                    value={meetingDuration}
                    onChange={(e) => setMeetingDuration(Number(e.target.value))}
                    style={{ width: '100%', fontSize: '13px' }}
                  >
                    <option value={15}>15 Minutes</option>
                    <option value={30}>30 Minutes</option>
                    <option value={45}>45 Minutes</option>
                    <option value={60}>1 Hour (60m)</option>
                    <option value={90}>1.5 Hours (90m)</option>
                    <option value={120}>2 Hours</option>
                  </select>
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, color: 'var(--notion-text-muted)', marginBottom: '5px' }}>
                    <span>📹 Google Meet / Video Link</span>
                    <button
                      type="button"
                      onClick={() => setMeetingLink('https://meet.google.com/new')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#00832d',
                        cursor: 'pointer',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        padding: 0,
                        textDecoration: 'underline',
                      }}
                    >
                      + Set Google Meet
                    </button>
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="url"
                      className="notion-input"
                      placeholder="https://meet.google.com/abc-defg-hij"
                      value={meetingLink}
                      onChange={(e) => setMeetingLink(e.target.value)}
                      style={{ flex: 1, fontSize: '13px' }}
                    />
                    <a
                      href="https://meet.google.com/new"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="notion-btn"
                      style={{
                        background: '#00832d',
                        color: '#ffffff',
                        border: 'none',
                        fontSize: '12px',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        textDecoration: 'none',
                        flexShrink: 0,
                      }}
                      title="Launch Google Meet in new tab to start a call"
                    >
                      <Video size={13} />
                      <span>Open Meet</span>
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Description Field */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--notion-text-dim)', marginBottom: '5px' }}>
                {itemType === 'ISSUE' ? (isTamil ? 'பிரச்சனை பற்றிய எளிய விவரம்' : 'Problem Details & Description') : t('taskDescription')}
              </label>
              <textarea
                className="notion-textarea"
                placeholder={
                  itemType === 'ISSUE'
                    ? (isTamil ? 'என்ன நடந்தது? எங்கு பிரச்சனை? எளிய குறிப்புகளை எழுதவும்...' : 'Describe what happened, affected systems, and operational impact...')
                    : t('taskDescPlaceholder')
                }
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>

            {/* Department and Assignee Multi-Assignment Section */}
            <div style={{ marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={15} style={{ color: '#2383e2' }} />
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--notion-text)' }}>
                    {t('department')} &amp; {t('assignedTo')}
                  </span>
                  {assignments.length > 1 && (
                    <span className="notion-tag tag-blue" style={{ fontSize: '10.5px', padding: '1px 7px', fontWeight: 700 }}>
                      {assignments.length} Targets
                    </span>
                  )}
                </div>

                {itemType !== 'GM_TASK' && (
                  <button
                    type="button"
                    onClick={handleAddAssignment}
                    className="notion-btn notion-btn-bordered"
                    style={{
                      fontSize: '11px',
                      padding: '3px 8px',
                      color: '#2383e2',
                      borderColor: 'rgba(35, 131, 226, 0.4)',
                      background: 'rgba(35, 131, 226, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontWeight: 600,
                    }}
                    title="Add another staff member or department to assign this task at the same time"
                  >
                    <Plus size={12} />
                    <span>+ Add More Assignee</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {assignments.map((assignment, index) => {
                  const deptStaff = staffCache[Number(assignment.department)] || (index === 0 ? departmentStaff : []);
                  const isLoadingThisStaff = loadingStaffMap[Number(assignment.department)];
                  const currentSelectedStaff = deptStaff.find((s) => s.id === Number(assignment.assigned_to));
                  const otherSelectedStaffIds = new Set(
                    assignments
                      .filter((_, i) => i !== index)
                      .map((a) => a.assigned_to)
                      .filter(Boolean)
                  );

                  return (
                    <div
                      key={assignment.id}
                      style={{
                        background: assignments.length > 1 ? 'var(--notion-item-bg)' : 'transparent',
                        border: assignments.length > 1 ? '1px solid var(--notion-border-subtle)' : 'none',
                        borderRadius: '9px',
                        padding: assignments.length > 1 ? '10px 12px' : '0',
                      }}
                    >
                      {assignments.length > 1 && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--notion-text-dim)' }}>
                            Target #{index + 1} {index === 0 ? '(Primary Assignment)' : '(Co-Assignee)'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveAssignment(index)}
                            className="notion-btn notion-btn-ghost"
                            style={{ fontSize: '11px', padding: '2px 6px', color: '#ef4444' }}
                            title="Remove this assignment target"
                          >
                            <Trash2 size={12} style={{ marginRight: '4px' }} />
                            <span>Remove</span>
                          </button>
                        </div>
                      )}

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '12px', color: 'var(--notion-text-dim)', marginBottom: '5px' }}>
                            {t('department')} {index === 0 && isRestrictedDept && directiveChannel === 'NONE' && <span style={{ color: 'var(--notion-text-dim)', fontSize: '11px' }}>({isTamil ? 'பூட்டப்பட்டது' : 'Locked'})</span>}
                          </label>
                          <select
                            className="notion-select"
                            disabled={index === 0 && isRestrictedDept && directiveChannel === 'NONE'}
                            value={assignment.department}
                            onChange={(e) => handleAssignmentDeptChange(index, e.target.value)}
                            style={{ width: '100%' }}
                          >
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '5px' }}>
                            <label style={{ fontSize: '12px', color: 'var(--notion-text-dim)' }}>
                              {t('assignedTo')}
                            </label>
                            {isStaff && currentUserId && index === 0 && (
                              <button
                                type="button"
                                onClick={() => handleAssignmentStaffChange(index, String(currentUserId))}
                                className="notion-btn"
                                style={{ fontSize: '11px', padding: '1px 6px', color: '#2383e2' }}
                              >
                                {isTamil ? 'எனக்கு ஒதுக்கு' : 'Assign to me'}
                              </button>
                            )}
                          </div>
                          <select
                            className="notion-select"
                            value={assignment.assigned_to}
                            onChange={(e) => handleAssignmentStaffChange(index, e.target.value)}
                            style={{ width: '100%' }}
                          >
                            <option value="">
                              {itemType === 'ISSUE'
                                ? (isTamil ? '— ஒதுக்கப்படவில்லை (மேலாளர் பார்வைக்கு) —' : '— Unassigned (Department Queue) —')
                                : (isTamil ? '— ஒதுக்கப்படவில்லை (யாருக்கும் தரப்படவில்லை) —' : '— Unassigned (Department Backlog) —')}
                            </option>
                            {currentUserId && (
                              <option
                                value={String(currentUserId)}
                                disabled={otherSelectedStaffIds.has(String(currentUserId))}
                              >
                                {isGM
                                  ? (isTamil ? '⭐ நானே செய்துகொள்கிறேன் (எனது சொந்த மேசை)' : '⭐ General Manager (Myself) — Assign to my own desk')
                                  : (isTamil ? '👤 நானே செய்கிறேன் (எனக்கு ஒதுக்கு)' : `👤 ${currentUserName || 'Myself'} (Assign to me)`)} {otherSelectedStaffIds.has(String(currentUserId)) ? '(Already selected)' : ''}
                              </option>
                            )}
                            {deptStaff.filter((s) => s.id !== currentUserId).map((s) => {
                              const isAlreadySelected = otherSelectedStaffIds.has(String(s.id));
                              return (
                                <option
                                  key={s.id}
                                  value={s.id}
                                  disabled={isAlreadySelected}
                                >
                                  {s.full_name || s.username} ({s.role === 'DEPT_MANAGER' ? 'Manager' : s.job_title || 'Staff'}) {s.email ? `— ${s.email}` : ''} {isAlreadySelected ? '⚠️ (Already selected)' : ''}
                                </option>
                              );
                            })}
                          </select>

                          {isLoadingThisStaff && (
                            <div style={{ fontSize: '11px', color: 'var(--notion-text-dim)', marginTop: '4px' }}>
                              Loading departmental staff...
                            </div>
                          )}
                          {!isLoadingThisStaff && deptStaff.length === 0 && assignment.department && (
                            <div style={{ fontSize: '11px', color: 'var(--tag-orange-text)', marginTop: '4px' }}>
                              ⚠️ No staff members in this department yet.
                            </div>
                          )}

                          {currentSelectedStaff && (
                            <div
                              style={{
                                marginTop: '8px',
                                padding: '6px 10px',
                                borderRadius: '5px',
                                background: 'rgba(35, 131, 226, 0.08)',
                                border: '1px solid rgba(35, 131, 226, 0.25)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontSize: '11px',
                                color: 'var(--notion-text)',
                              }}
                            >
                              <Mail size={13} style={{ color: '#2383e2', flexShrink: 0 }} />
                              <div>
                                <div>
                                  Assigned: <strong>{currentSelectedStaff.full_name || currentSelectedStaff.username}</strong>
                                </div>
                                <div style={{ color: 'var(--notion-text-muted)', fontSize: '10.5px' }}>
                                  Email notification: <strong style={{ color: '#2383e2' }}>{currentSelectedStaff.email || 'None'}</strong>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {itemType !== 'GM_TASK' && assignments.length === 1 && (
                <div style={{ marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={handleAddAssignment}
                    className="notion-btn notion-btn-ghost"
                    style={{
                      fontSize: '11.5px',
                      padding: '4px 8px',
                      color: '#2383e2',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Plus size={12} />
                    <span>+ Add More (Assign to 2 or more staff / departments simultaneously)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Priority & Due Date */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--notion-text-dim)', marginBottom: '5px' }}>
                  {t('priority')}
                </label>
                <select
                  className="notion-select"
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value as Priority })}
                >
                  <option value="LOW">{isTamil ? 'குறைவு (Low)' : 'Low'}</option>
                  <option value="MEDIUM">{isTamil ? 'சாதாரண (Medium)' : 'Medium'}</option>
                  <option value="HIGH">{isTamil ? 'முக்கியம் (High)' : 'High (Important)'}</option>
                  <option value="URGENT">{isTamil ? 'மிக அவசரம்! (Urgent)' : 'Urgent (Immediate Attention)'}</option>
                </select>
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '5px' }}>
                  <label style={{ fontSize: '12px', color: 'var(--notion-text-dim)' }}>
                    {t('dueDate')}
                  </label>
                  {timelineSummary && (
                    <span className={`notion-tag ${timelineSummary.tagClass}`} style={{ fontSize: '11px', padding: '1px 6px' }}>
                      {timelineSummary.label}
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  className="notion-input"
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                />
                {/* Quick Presets */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setQuickDeadline(0)}
                    className="notion-btn notion-btn-bordered"
                    style={{ fontSize: '11px', padding: '2px 6px', lineHeight: 1.2 }}
                  >
                    {t('today')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDeadline(1)}
                    className="notion-btn notion-btn-bordered"
                    style={{ fontSize: '11px', padding: '2px 6px', lineHeight: 1.2 }}
                  >
                    {t('tomorrow')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDeadline(3)}
                    className="notion-btn notion-btn-bordered"
                    style={{ fontSize: '11px', padding: '2px 6px', lineHeight: 1.2 }}
                  >
                    {isTamil ? '+3 நாட்கள்' : '+3 Days'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickDeadline(7)}
                    className="notion-btn notion-btn-bordered"
                    style={{ fontSize: '11px', padding: '2px 6px', lineHeight: 1.2 }}
                  >
                    {isTamil ? '+1 வாரம்' : '+1 Week'}
                  </button>
                </div>
              </div>
            </div>

            {/* Optional Image / Document Attachment */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '5px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <label style={{ fontSize: '12px', color: 'var(--notion-text-dim)', fontWeight: 600 }}>
                    {isTamil ? '📎 ஆவணம் / புகைப்படம் இணைக்க' : '📎 Attachment (Photo, PDF, Excel, PPT)'}
                  </label>
                  <span className="notion-tag tag-gray" style={{ fontSize: '10px', padding: '1px 6px', fontWeight: 500 }}>
                    {isTamil ? 'விருப்பம் (கட்டாயமில்லை)' : 'Optional (Not Required)'}
                  </span>
                </div>
                {attachmentImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentImage('');
                      setAttachedDocName('');
                    }}
                    className="notion-btn notion-btn-ghost"
                    style={{ fontSize: '11px', color: '#ef4444', padding: '1px 6px' }}
                  >
                    {isTamil ? 'நீக்கு' : 'Remove Attachment'}
                  </button>
                )}
              </div>

              {attachmentImage ? (
                (() => {
                  const lower = (attachmentImage + (attachedDocName || '')).toLowerCase();
                  const isPdf = lower.includes('.pdf') || lower.includes('application/pdf');
                  const isPpt = lower.includes('.ppt') || lower.includes('.pptx') || lower.includes('presentation') || lower.includes('powerpoint');
                  const isExcel = lower.includes('.xls') || lower.includes('.xlsx') || lower.includes('.csv') || lower.includes('spreadsheet') || lower.includes('excel');

                  if (isPdf) {
                    return (
                      <div style={{ padding: '12px 14px', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '24px' }}>📄</span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--notion-text)' }}>{attachedDocName || 'Attached Document.pdf'}</div>
                          <span style={{ fontSize: '11px', color: '#ef4444', fontWeight: 600 }}>PDF Document (Ready to attach)</span>
                        </div>
                      </div>
                    );
                  }
                  if (isPpt) {
                    return (
                      <div style={{ padding: '12px 14px', background: 'rgba(234, 88, 12, 0.08)', border: '1px solid rgba(234, 88, 12, 0.25)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '24px' }}>📽️</span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--notion-text)' }}>{attachedDocName || 'Attached Presentation.pptx'}</div>
                          <span style={{ fontSize: '11px', color: '#ea580c', fontWeight: 600 }}>PowerPoint Presentation (Ready to attach)</span>
                        </div>
                      </div>
                    );
                  }
                  if (isExcel) {
                    return (
                      <div style={{ padding: '12px 14px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: '24px' }}>📊</span>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--notion-text)' }}>{attachedDocName || 'Attached Spreadsheet.xlsx'}</div>
                          <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600 }}>Excel / Spreadsheet (Ready to attach)</span>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div style={{ position: 'relative', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--notion-border)', maxHeight: '180px', background: 'rgba(0,0,0,0.1)' }}>
                      <img
                        src={attachmentImage}
                        alt="Attachment preview"
                        style={{ width: '100%', maxHeight: '180px', objectFit: 'contain' }}
                      />
                    </div>
                  );
                })()
              ) : (
                <label
                  className="notion-btn notion-btn-bordered"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px',
                    borderStyle: 'dashed',
                    cursor: 'pointer',
                    width: '100%',
                    color: 'var(--notion-text-muted)',
                  }}
                >
                  <Camera size={14} />
                  <span style={{ fontSize: '12px' }}>
                    {isTamil ? 'கோப்பு அல்லது படத்தைத் தேர்வு செய்யவும் (விருப்பம்)' : 'Choose photo, PDF, Excel, or PPT file (Optional)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf,.pdf,.xlsx,.xls,.csv,.ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const lowerName = file.name.toLowerCase();
                        const isDoc = file.type === 'application/pdf' ||
                                      lowerName.endsWith('.pdf') ||
                                      lowerName.endsWith('.xlsx') ||
                                      lowerName.endsWith('.xls') ||
                                      lowerName.endsWith('.csv') ||
                                      lowerName.endsWith('.pptx') ||
                                      lowerName.endsWith('.ppt') ||
                                      file.type.includes('presentation') ||
                                      file.type.includes('powerpoint') ||
                                      file.type.includes('spreadsheet') ||
                                      file.type.includes('excel');

                        const reader = new FileReader();
                        if (isDoc) {
                          reader.onload = () => {
                            setAttachedDocName(file.name);
                            setAttachmentImage(reader.result as string);
                          };
                          reader.readAsDataURL(file);
                        } else {
                          reader.onload = (event) => {
                            const img = new window.Image();
                            img.onload = () => {
                              const canvas = document.createElement('canvas');
                              const maxDim = 1200;
                              let width = img.width;
                              let height = img.height;
                              if (width > maxDim || height > maxDim) {
                                if (width > height) {
                                  height = Math.round((height * maxDim) / width);
                                  width = maxDim;
                                } else {
                                  width = Math.round((width * maxDim) / height);
                                  height = maxDim;
                                }
                              }
                              canvas.width = width;
                              canvas.height = height;
                              const ctx = canvas.getContext('2d');
                              if (ctx) {
                                ctx.drawImage(img, 0, 0, width, height);
                                setAttachedDocName(file.name);
                                setAttachmentImage(canvas.toDataURL('image/jpeg', 0.7));
                              } else {
                                setAttachedDocName(file.name);
                                setAttachmentImage(event.target?.result as string);
                              }
                            };
                            img.src = event.target?.result as string;
                          };
                          reader.readAsDataURL(file);
                        }
                      }
                    }}
                    style={{ display: 'none' }}
                  />
                </label>
              )}
              <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--notion-text-dim)' }}>
                ℹ️ Attachments (Photos, PDF, Excel, PPT) are 100% optional. You can create tickets without attaching a file.
              </div>
            </div>

            {/* Email Notification Callout */}
            <div
              className="notion-callout"
              style={{
                marginTop: '16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                fontSize: '12px',
                lineHeight: 1.5,
                background: itemType === 'ISSUE' ? 'rgba(225, 29, 72, 0.08)' : selectedStaff ? 'rgba(35, 131, 226, 0.12)' : 'rgba(35, 131, 226, 0.08)',
                border: itemType === 'ISSUE' ? '1px solid rgba(225, 29, 72, 0.25)' : selectedStaff ? '1px solid rgba(35, 131, 226, 0.35)' : '1px solid rgba(35, 131, 226, 0.25)',
                borderRadius: '6px',
                padding: '10px 14px',
              }}
            >
              <Mail size={16} style={{ color: itemType === 'ISSUE' ? '#e11d48' : '#2383e2', marginTop: '2px', flexShrink: 0 }} />
              <div>
                <strong style={{ color: 'var(--notion-text)', display: 'block', marginBottom: '2px' }}>
                  {itemType === 'ISSUE'
                    ? '🚨 Automated Department Issue Alerts'
                    : assignments.length > 1
                    ? `✉️ Single Task with Multi-Staff Assignment (${assignments.length} Assignees)`
                    : selectedStaff
                    ? `✉️ Direct Email Dispatch to ${selectedStaff.full_name}`
                    : 'Automated Timeline Mail Dispatch'}
                </strong>
                <span style={{ color: 'var(--notion-text-muted)' }}>
                  {itemType === 'ISSUE' ? (
                    'When submitted, an incident alert email with priority details will be dispatched immediately to the Department Manager and General Manager.'
                  ) : assignments.length > 1 ? (
                    `When submitted, 1 single task will be created with all ${assignments.length} selected staff members and departments assigned and displayed in the task details.`
                  ) : selectedStaff ? (
                    <>
                      When created, an email with task specifications and timeline will be sent to{' '}
                      <strong style={{ color: '#2383e2' }}>{selectedStaff.email}</strong>.
                    </>
                  ) : (
                    'When assigned to a staff member, an automated assignment notice email with deliverables and timeline milestone countdown will be dispatched.'
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Controls */}
          <div
            style={{
              padding: '14px 24px',
              borderTop: '1px solid var(--notion-border)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              background: 'var(--notion-hover)',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="notion-btn notion-btn-bordered"
              disabled={loading}
              style={{ borderRadius: '8px', padding: '7px 16px', fontSize: '12.5px', fontWeight: 600 }}
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="notion-btn notion-btn-primary"
              disabled={loading}
              style={{
                borderRadius: '8px',
                padding: '7px 20px',
                fontSize: '12.5px',
                fontWeight: 700,
                background: itemType === 'ISSUE'
                  ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
                  : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                boxShadow: itemType === 'ISSUE'
                  ? '0 4px 14px rgba(239, 68, 68, 0.3)'
                  : '0 4px 14px rgba(37, 99, 235, 0.3)',
                color: '#ffffff',
                border: 'none',
              }}
            >
              {loading
                ? (isTamil ? 'உருவாக்குகிறது...' : 'Submitting...')
                : itemType === 'ISSUE'
                ? (isTamil ? '🚨 பிரச்சனையைப் பதிவு செய்' : '🚨 Report Problem')
                : assignments.length > 1
                ? (isTamil ? `பணியை உருவாக்கு (${assignments.length} பேர்)` : `Create Task (${assignments.length} Assignees)`)
                : (isTamil ? 'பணியை உருவாக்கு' : 'Create Task')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
