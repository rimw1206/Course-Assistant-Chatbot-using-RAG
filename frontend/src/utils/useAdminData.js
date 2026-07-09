import { useCallback, useRef, useState } from "react";
import { API, authH, jsonH, loadNav } from "./adminConstants";

export const useAdminData = () => {
  const wlFileRef = useRef(null);
  const bulkFileRef = useRef(null);
  const docFileRef = useRef(null);

  const _nav = loadNav();

  const [stats, setStats] = useState(null);

  // whitelist / users
  const [whitelist, setWhitelist] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [wlUploading, setWlUploading] = useState(false);
  const [wlResult, setWlResult] = useState(null);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkUploadResult, setBulkUploadResult] = useState(null);

  // courses
  const [courses, setCourses] = useState([]);
  const [courseSearch, setCourseSearch] = useState("");
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [showCreateCourse, setShowCreateCourse] = useState(false);
  const [newCourse, setNewCourse] = useState({ code: "", name: "", description: "" });
  const [createCourseErr, setCreateCourseErr] = useState("");
  const [creatingCourse, setCreatingCourse] = useState(false);

  // classes
  const [selectedCourse, setSelectedCourse] = useState(_nav.selectedCourse || null);
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [newClass, setNewClass] = useState({ code: "", name: "", semester: "" });
  const [createClassErr, setCreateClassErr] = useState("");
  const [creatingClass, setCreatingClass] = useState(false);

  // members
  const [selectedClass, setSelectedClass] = useState(_nav.selectedClass || null);
  const [members, setMembers] = useState({ teachers: [], students: [] });
  const [memberTab, setMemberTab] = useState(_nav.memberTab || "teacher");
  const [memberSearch, setMemberSearch] = useState("");
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [removingMember, setRemovingMember] = useState(null);

  // documents
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docUploading, setDocUploading] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // ── fetch ──────────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    const r = await fetch(`${API}/admin/stats`, { headers: authH() });
    if (r.ok) setStats(await r.json());
  }, []);

  const fetchWhitelist = useCallback(async () => {
    setLoading(true);
    const p = new URLSearchParams({ limit: 200 });
    if (search) p.set("search", search);
    if (roleFilter) p.set("role", roleFilter);
    const r = await fetch(`${API}/admin/whitelist?${p}`, { headers: authH() });
    if (r.ok) { const d = await r.json(); setWhitelist(d.items); }
    setLoading(false);
  }, [search, roleFilter]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const p = new URLSearchParams({ limit: 200 });
    if (search) p.set("search", search);
    if (roleFilter) p.set("role", roleFilter);
    const r = await fetch(`${API}/admin/users?${p}`, { headers: authH() });
    if (r.ok) { const d = await r.json(); setUsers(d.users); }
    setLoading(false);
  }, [search, roleFilter]);

  const fetchCourses = useCallback(async () => {
    setLoadingCourses(true);
    const p = new URLSearchParams({ limit: 100 });
    if (courseSearch) p.set("search", courseSearch);
    const r = await fetch(`${API}/admin/courses?${p}`, { headers: authH() });
    if (r.ok) { const d = await r.json(); setCourses(d.courses || []); }
    setLoadingCourses(false);
  }, [courseSearch]);

  const fetchClasses = useCallback(async (courseId) => {
    if (!courseId) return;
    setLoadingClasses(true);
    const r = await fetch(`${API}/admin/courses/${courseId}/classes`, { headers: authH() });
    if (r.ok) { const d = await r.json(); setClasses(d.classes || []); }
    setLoadingClasses(false);
  }, []);

  const fetchMembers = useCallback(async (classId) => {
    if (!classId) return;
    setLoadingMembers(true);
    const r = await fetch(`${API}/admin/classes/${classId}/members`, { headers: authH() });
    if (r.ok) { const d = await r.json(); setMembers({ teachers: d.teachers || [], students: d.students || [] }); }
    setLoadingMembers(false);
  }, []);

  const fetchDocuments = useCallback(async (classId) => {
    if (!classId) return;
    setLoadingDocs(true);
    const r = await fetch(`${API}/admin/classes/${classId}/documents`, { headers: authH() });
    if (r.ok) { const d = await r.json(); setDocuments(d.documents || []); }
    setLoadingDocs(false);
  }, []);

  // ── upload factory ──────────────────────────────────────────────
  const mkUpload = (url, setUploading, setResult, onSuccess, fileRef) => async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    setUploading(true); setResult(null);
    const form = new FormData(); form.append("file", file);
    try {
      const r = await fetch(url, { method: "POST", headers: authH(), body: form });
      const d = await r.json(); setResult({ ok: r.ok, ...d });
      if (r.ok) onSuccess();
    } catch { setResult({ ok: false, message: "Lỗi kết nối server" }); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  const handleWlUpload = mkUpload(
    `${API}/admin/whitelist/upload`, setWlUploading, setWlResult,
    () => { fetchWhitelist(); fetchStats(); }, wlFileRef
  );

  const handleBulkUpload = mkUpload(
    `${API}/admin/data/bulk-upload`, setBulkUploading, setBulkUploadResult,
    () => { fetchCourses(); fetchStats(); }, bulkFileRef
  );

  // ── delete ──────────────────────────────────────────────────────
  const handleDeleteWl = (id) => setConfirmDialog({ type: "whitelist", id, title: "Xác nhận xoá email", message: "Xoá email này khỏi whitelist?" });
  const handleDeleteCourse = (courseId, e) => { e?.stopPropagation(); setConfirmDialog({ type: "course", courseId, title: "Xác nhận xoá môn học", message: "Xoá môn học này? Toàn bộ lớp và thành viên liên quan cũng sẽ bị xoá." }); };
  const handleDeleteClass = (classId, e, courseId) => { e?.stopPropagation(); if (!courseId) return; setConfirmDialog({ type: "class", classId, courseId, title: "Xác nhận xoá lớp", message: "Xoá lớp này? Toàn bộ thành viên trong lớp cũng sẽ bị xoá." }); };
  const handleDeleteDoc = (docId, classId) => { if (!classId) return; setConfirmDialog({ type: "document", docId, classId, title: "Xác nhận xoá tài liệu", message: "Xoá tài liệu này khỏi lớp học?" }); };

  const handleRemoveMember = async (removingMember, selectedClass, selectedCourse) => {
    if (!removingMember || !selectedClass) return;
    await fetch(`${API}/admin/classes/${selectedClass._id}/members/${removingMember.userId}?role=${removingMember.role}`, { method: "DELETE", headers: authH() });
    fetchMembers(selectedClass._id);
    fetchClasses(selectedCourse?._id);
  };

  // ── create ──────────────────────────────────────────────────────
  const handleCreateCourse = async (onSuccess) => {
    if (!newCourse.code.trim() || !newCourse.name.trim()) { setCreateCourseErr("Vui lòng nhập mã và tên môn."); return; }
    setCreatingCourse(true); setCreateCourseErr("");
    const r = await fetch(`${API}/admin/courses`, { method: "POST", headers: jsonH(), body: JSON.stringify(newCourse) });
    const d = await r.json();
    if (r.ok) { setShowCreateCourse(false); setNewCourse({ code: "", name: "", description: "" }); fetchCourses(); fetchStats(); onSuccess?.(); }
    else setCreateCourseErr(d.message || "Lỗi tạo môn học.");
    setCreatingCourse(false);
  };

  const handleCreateClass = async (selectedCourse) => {
    if (!newClass.code.trim()) { setCreateClassErr("Vui lòng nhập mã lớp."); return; }
    setCreatingClass(true); setCreateClassErr("");
    const r = await fetch(`${API}/admin/courses/${selectedCourse._id}/classes`, { method: "POST", headers: jsonH(), body: JSON.stringify(newClass) });
    const d = await r.json();
    if (r.ok) { setShowCreateClass(false); setNewClass({ code: "", name: "", semester: "" }); fetchClasses(selectedCourse._id); }
    else setCreateClassErr(d.message || "Lỗi tạo lớp.");
    setCreatingClass(false);
  };

  // ── document upload ─────────────────────────────────────────────
  const handleDocFileChange = async (e, selectedClass) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !selectedClass) return;
    setDocUploading(true);
    const form = new FormData();
    files.forEach(f => form.append("files", f));
    try {
      const r = await fetch(`${API}/admin/classes/${selectedClass._id}/documents`, { method: "POST", headers: authH(), body: form });
      const d = await r.json();
      if (r.ok) { fetchDocuments(selectedClass._id); fetchStats(); }
      else alert(d.message || "Upload thất bại");
    } catch { alert("Lỗi kết nối server"); }
    finally { setDocUploading(false); if (docFileRef.current) docFileRef.current.value = ""; }
  };

  // ── confirm delete ──────────────────────────────────────────────
  const handleConfirmDelete = async (setSelectedCourse, setSelectedClass, setCourseLevel) => {
    if (!confirmDialog || confirmLoading) return;
    setConfirmLoading(true);
    try {
      if (confirmDialog.type === "whitelist") {
        await fetch(`${API}/admin/whitelist/${confirmDialog.id}`, { method: "DELETE", headers: authH() });
        fetchWhitelist(); fetchStats();
      } else if (confirmDialog.type === "course") {
        await fetch(`${API}/admin/courses/${confirmDialog.courseId}`, { method: "DELETE", headers: authH() });
        fetchCourses(); fetchStats();
        if (selectedCourse?._id === confirmDialog.courseId) { setCourseLevel("list"); setSelectedCourse(null); setSelectedClass(null); }
      } else if (confirmDialog.type === "class") {
        await fetch(`${API}/admin/courses/${confirmDialog.courseId}/classes/${confirmDialog.classId}`, { method: "DELETE", headers: authH() });
        fetchClasses(confirmDialog.courseId); fetchStats();
        if (selectedClass?._id === confirmDialog.classId) { setCourseLevel("classes"); setSelectedClass(null); }
      } else if (confirmDialog.type === "document") {
        setDeletingDocId(confirmDialog.docId);
        await fetch(`${API}/admin/documents/${confirmDialog.docId}`, { method: "DELETE", headers: authH() });
        setDeletingDocId(null);
        fetchDocuments(confirmDialog.classId); fetchStats();
      }
      setConfirmDialog(null);
    } finally { setConfirmLoading(false); setDeletingDocId(null); }
  };

  const downloadDoc = (docId, filename) => {
    const token = localStorage.getItem("token");
    const a = document.createElement("a");
    a.href = `${API}/admin/documents/${docId}/download?token=${token}`;
    a.download = filename;
    a.click();
  };

  return {
    wlFileRef, bulkFileRef, docFileRef,
    stats, setStats,
    whitelist, users, search, setSearch, roleFilter, setRoleFilter, loading,
    wlUploading, wlResult, bulkUploading, bulkUploadResult,
    courses, courseSearch, setCourseSearch, loadingCourses,
    showCreateCourse, setShowCreateCourse, newCourse, setNewCourse, createCourseErr, creatingCourse,
    selectedCourse, setSelectedCourse,
    classes, loadingClasses,
    showCreateClass, setShowCreateClass, newClass, setNewClass, createClassErr, creatingClass,
    selectedClass, setSelectedClass,
    members, memberTab, setMemberTab, memberSearch, setMemberSearch, loadingMembers,
    removingMember, setRemovingMember,
    documents, loadingDocs, docUploading, deletingDocId,
    confirmDialog, setConfirmDialog, confirmLoading,
    fetchStats, fetchWhitelist, fetchUsers, fetchCourses, fetchClasses, fetchMembers, fetchDocuments,
    handleWlUpload, handleBulkUpload,
    handleDeleteWl, handleDeleteCourse, handleDeleteClass, handleDeleteDoc,
    handleRemoveMember, handleCreateCourse, handleCreateClass,
    handleDocFileChange, handleConfirmDelete, downloadDoc,
  };
};