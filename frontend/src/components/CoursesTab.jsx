import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowRight, faChevronRight, faCircleNotch, faInbox, faRotateRight } from "@fortawesome/free-solid-svg-icons";
import { FONT, dlBulkTemplate, bH, bL, bD, bU, dH, dL, dD, dU } from "../utils/adminConstants";
import { UploadSection, RoleBadge } from "./adminAtoms";

// ── Level 1: Courses list ──────────────────────────────────────
const CoursesList = ({ courses, courseSearch, setCourseSearch, loadingCourses, bulkFileRef, bulkUploading, handleBulkUpload, bulkUploadResult, handleDeleteCourse, goToClasses }) => (
  <>
    <UploadSection
      label="Upload dữ liệu (Môn học, Lớp, Thành viên)"
      hint="1 file Excel với 3 sheets: Courses (mã, tên, mô tả), Classes (mã môn, mã lớp, tên, học kỳ), Members (mã môn, mã lớp, email)."
      fileId="bulk-upload" fileRef={bulkFileRef} uploading={bulkUploading} onChange={handleBulkUpload}
      onTemplate={dlBulkTemplate}
      result={bulkUploadResult ? { ok: !bulkUploadResult.hasErrors, message: bulkUploadResult.message, errors: bulkUploadResult.errors } : null}
    />
    <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
      <input value={courseSearch} onChange={e => setCourseSearch(e.target.value)} placeholder="Tìm theo mã hoặc tên môn..."
        style={{ border: "2px solid #000", padding: "9px 12px", fontFamily: FONT, fontWeight: 600, fontSize: 13, outline: "none", minWidth: 260, background: "#fff" }} />
    </div>
    {loadingCourses
      ? <div style={{ padding: 32, textAlign: "center", fontWeight: 700, color: "#888" }}>Đang tải...</div>
      : courses.length === 0
        ? <div style={{ border: "3px solid #000", padding: 48, textAlign: "center", background: "#faf7f2" }}><p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "#888" }}>Chưa có môn học nào.</p></div>
        : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px,1fr))", gap: 16 }}>
          {courses.map(course => (
            <div key={course._id} style={{ border: "3px solid #000", background: "#fff", boxShadow: "5px 5px 0 #000", padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <span style={{ border: "2px solid #000", background: "#ffe500", padding: "3px 10px", fontSize: 12, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase" }}>{course.code}</span>
                <button onClick={e => handleDeleteCourse(course._id, e)} onMouseEnter={dH} onMouseLeave={dL} onMouseDown={dD} onMouseUp={dU}
                  style={{ border: "2px solid #c00", background: "#fff0f0", color: "#900", boxShadow: "4px 4px 0 #8b0000", padding: "3px 10px", fontWeight: 800, cursor: "pointer", fontSize: 11, flexShrink: 0, transition: "transform 0.08s, box-shadow 0.08s" }}>
                  Xoá
                </button>
              </div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900, lineHeight: 1.2 }}>{course.name}</h3>
              {course.description && <p style={{ margin: 0, fontSize: 12, color: "#666", fontWeight: 600 }}>{course.description}</p>}
              <span style={{ border: "2px solid #000", background: "#ffd9a0", padding: "4px 10px", fontSize: 12, fontWeight: 800, alignSelf: "flex-start" }}>{course.classCount ?? 0} lớp</span>
              <button onClick={() => goToClasses(course)} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
                style={{ border: "3px solid #000", background: "#000", color: "#ffe500", boxShadow: "4px 4px 0 #000", padding: "9px 14px", fontWeight: 900, cursor: "pointer", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, transition: "transform 0.08s, box-shadow 0.08s", fontFamily: FONT, marginTop: "auto" }}>
                Xem lớp học <FontAwesomeIcon icon={faArrowRight} />
              </button>
            </div>
          ))}
        </div>
    }
  </>
);

// ── Level 2: Classes list ──────────────────────────────────────
const ClassesList = ({ classes, courseSearch, setCourseSearch, loadingClasses, handleDeleteClass, goToMembers, selectedCourse }) => (
  <>
    <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
      <input value={courseSearch} onChange={e => setCourseSearch(e.target.value)} placeholder="Tìm theo mã hoặc tên lớp..."
        style={{ border: "2px solid #000", padding: "9px 12px", fontFamily: FONT, fontWeight: 600, fontSize: 13, outline: "none", minWidth: 260, background: "#fff" }} />
    </div>
    {loadingClasses
      ? <div style={{ padding: 32, textAlign: "center", fontWeight: 700, color: "#888" }}>Đang tải...</div>
      : classes.length === 0
        ? <div style={{ border: "3px solid #000", padding: 40, textAlign: "center", background: "#faf7f2" }}><p style={{ margin: 0, fontWeight: 700, color: "#888" }}>Chưa có lớp nào.</p></div>
        : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px,1fr))", gap: 14 }}>
          {classes.map(cls => (
            <div key={cls._id} style={{ border: "3px solid #000", background: "#fff", boxShadow: "5px 5px 0 #000", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <span style={{ border: "2px solid #000", background: "#ffd9a0", padding: "3px 10px", fontSize: 13, fontWeight: 900, letterSpacing: 1 }}>Lớp {cls.code}</span>
                <button onClick={e => handleDeleteClass(cls._id, e, selectedCourse?._id)} onMouseEnter={dH} onMouseLeave={dL} onMouseDown={dD} onMouseUp={dU}
                  style={{ border: "2px solid #c00", background: "#fff0f0", color: "#900", boxShadow: "4px 4px 0 #8b0000", padding: "3px 10px", fontWeight: 800, cursor: "pointer", fontSize: 11, flexShrink: 0, transition: "transform 0.08s, box-shadow 0.08s" }}>
                  Xoá
                </button>
              </div>
              {cls.name && <p style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>{cls.name}</p>}
              {cls.semester && <p style={{ margin: 0, fontSize: 12, color: "#666", fontWeight: 600 }}>{cls.semester}</p>}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <span style={{ border: "2px solid #000", background: "#b8ff9f", padding: "4px 10px", fontSize: 12, fontWeight: 800 }}>{cls.teacherCount ?? 0} GV</span>
                <span style={{ border: "2px solid #000", background: "#9ef0ff", padding: "4px 10px", fontSize: 12, fontWeight: 800 }}>{cls.studentCount ?? 0} SV</span>
              </div>
              <button onClick={() => goToMembers(cls)} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
                style={{ border: "3px solid #000", background: "#000", color: "#ffe500", boxShadow: "4px 4px 0 #000", padding: "9px 14px", fontWeight: 900, cursor: "pointer", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5, transition: "transform 0.08s, box-shadow 0.08s", fontFamily: FONT, marginTop: "auto" }}>
                Quản lý thành viên <FontAwesomeIcon icon={faArrowRight} />
              </button>
            </div>
          ))}
        </div>
    }
  </>
);

// ── Level 3: Members panel ─────────────────────────────────────
const MembersPanel = ({ members, memberTab, setMemberTab, memberSearch, setMemberSearch, loadingMembers, setRemovingMember }) => {
  const filteredMembers = (memberTab === "teacher" ? members.teachers : members.students)
    .filter(m => !memberSearch || m.email?.toLowerCase().includes(memberSearch.toLowerCase()) || m.name?.toLowerCase().includes(memberSearch.toLowerCase()));
  return (
    <div style={{ border: "3px solid #000" }}>
      <div style={{ display: "flex", borderBottom: "3px solid #000" }}>
        {[["teacher", `Giảng viên (${members.teachers.length})`], ["student", `Sinh viên (${members.students.length})`]].map(([k, l]) => (
          <button key={k} onClick={() => { setMemberTab(k); setMemberSearch(""); }}
            style={{ border: "none", borderRight: "3px solid #000", background: memberTab === k ? "#ffe500" : "#f5f0e8", padding: "9px 20px", fontWeight: 900, cursor: "pointer", fontSize: 12, textTransform: "uppercase", fontFamily: FONT }}>
            {l}
          </button>
        ))}
        <div style={{ flex: 1 }} />
      </div>
      <div style={{ padding: "10px 14px", borderBottom: "3px solid #000" }}>
        <input value={memberSearch} onChange={e => setMemberSearch(e.target.value)} placeholder="Tìm theo tên hoặc email..."
          style={{ border: "2px solid #000", padding: "7px 10px", fontFamily: FONT, fontWeight: 600, fontSize: 13, outline: "none", minWidth: 260, background: "#fff" }} />
      </div>
      <div style={{ overflowX: "auto" }}>
        {loadingMembers
          ? <div style={{ padding: 28, textAlign: "center", fontWeight: 700, color: "#888" }}>Đang tải...</div>
          : filteredMembers.length === 0
            ? <p style={{ padding: 24, textAlign: "center", color: "#888", fontWeight: 600 }}>{memberTab === "teacher" ? "Chưa có giảng viên nào." : "Chưa có sinh viên nào."}</p>
            : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12, padding: 12 }}>
              {filteredMembers.map((m) => (
                <div key={m._id} style={{ border: "2px solid #000", background: "#fff", padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Tên</p>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 13 }}>{m.name || "—"}</p>
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Email</p>
                    <p style={{ margin: 0, color: "#444", fontWeight: 600, fontSize: 12, wordBreak: "break-all" }}>{m.email}</p>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Role</p>
                      <RoleBadge role={memberTab === "teacher" ? "teacher" : "student"} />
                    </div>
                    <button onClick={() => setRemovingMember({ userId: m._id, role: memberTab, name: m.name || m.email })}
                      onMouseEnter={dH} onMouseLeave={dL} onMouseDown={dD} onMouseUp={dU}
                      style={{ border: "2px solid #c00", background: "#fff0f0", color: "#900", boxShadow: "4px 4px 0 #8b0000", padding: "4px 10px", fontWeight: 800, cursor: "pointer", fontSize: 11, flexShrink: 0, transition: "transform 0.08s, box-shadow 0.08s" }}>
                      Xoá
                    </button>
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Ngày thêm</p>
                    <p style={{ margin: 0, color: "#666", fontWeight: 600, fontSize: 12 }}>{m.joinedAt ? new Date(m.joinedAt).toLocaleDateString("vi-VN") : "—"}</p>
                  </div>
                </div>
              ))}
            </div>
        }
      </div>
    </div>
  );
};

// ── Level 3: Documents panel ───────────────────────────────────
const DocumentsPanel = ({ documents, loadingDocs, docUploading, docFileRef, deletingDocId, confirmLoading, handleDocFileChange, handleDeleteDoc, fetchDocuments, downloadDoc, selectedClass }) => {
  const extColor = { pdf: "#ff9e9e", docx: "#9ec8ff", doc: "#9ec8ff", pptx: "#ffbc9e", ppt: "#ffbc9e", txt: "#d4d4d4" };
  const statusColor = { pending: "#ffd9a0", processing: "#9ef0ff", ready: "#b8ff9f", error: "#ffb4b4" };
  const statusLabel = { pending: "Chờ xử lý", processing: "Đang xử lý", ready: "Sẵn sàng", error: "Lỗi" };
  const fmtSize = (bytes) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;

  return (
    <>
      <div style={{ border: "3px solid #000", background: "#faf7f2", padding: 18, marginBottom: 20 }}>
        <p style={{ margin: "0 0 5px", fontSize: 11, fontWeight: 900, letterSpacing: 1.8, textTransform: "uppercase", color: "#777" }}>Upload tài liệu</p>
        <p style={{ margin: "0 0 14px", fontSize: 13, fontWeight: 600, color: "#555" }}>
          Hỗ trợ: <strong>PDF, DOCX, PPTX, TXT</strong> — tối đa 20 file / lần, mỗi file ≤ 50 MB.
        </p>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <input ref={docFileRef} type="file" id="doc-upload" multiple accept=".pdf,.docx,.doc,.pptx,.ppt,.txt"
            onChange={e => handleDocFileChange(e, selectedClass)} style={{ display: "none" }} />
          <label htmlFor="doc-upload" onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
            style={{ border: "3px solid #000", background: docUploading ? "#eee" : "#ffe500", boxShadow: "4px 4px 0 #000", padding: "12px 24px", fontWeight: 900, cursor: docUploading ? "not-allowed" : "pointer", fontSize: 14, display: "inline-flex", alignItems: "center", gap: 8, fontFamily: FONT, transition: "transform 0.08s, box-shadow 0.08s" }}>
            {docUploading ? <><FontAwesomeIcon icon={faCircleNotch} spin /> Đang upload...</> : "Chọn tài liệu"}
          </label>
        </div>
      </div>

      <div style={{ border: "3px solid #000" }}>
        <div style={{ padding: "10px 16px", borderBottom: "3px solid #000", background: "#f5f0e8", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontWeight: 900, fontSize: 12, letterSpacing: 1.6, textTransform: "uppercase", color: "#555" }}>{documents.length} tài liệu</span>
          <button onClick={() => fetchDocuments(selectedClass._id)}
            style={{ border: "2px solid #000", background: "#fff", padding: "4px 12px", fontWeight: 800, cursor: "pointer", fontSize: 12, fontFamily: FONT }}>
            <FontAwesomeIcon icon={faRotateRight} /> Làm mới
          </button>
        </div>
        {loadingDocs
          ? <div style={{ padding: 32, textAlign: "center", fontWeight: 700, color: "#888" }}>Đang tải...</div>
          : documents.length === 0
            ? <div style={{ padding: 48, textAlign: "center" }}>
              <p style={{ margin: 0, fontSize: 32 }}><FontAwesomeIcon icon={faInbox} /></p>
              <p style={{ margin: "10px 0 0", fontWeight: 700, color: "#888" }}>Chưa có tài liệu nào.</p>
            </div>
            : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12, padding: 12 }}>
              {documents.map((doc) => {
                const ext = doc.originalName.split(".").pop().toLowerCase();
                return (
                  <div key={doc._id} style={{ border: "2px solid #000", background: "#fff", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                    <div>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Tên file</p>
                      <p style={{ margin: 0, fontWeight: 700, fontSize: 13, wordBreak: "break-word" }} title={doc.originalName}>{doc.originalName}</p>
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <div>
                        <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Loại</p>
                        <span style={{ background: extColor[ext] || "#eee", border: "2px solid #000", padding: "2px 8px", fontSize: 11, fontWeight: 900, textTransform: "uppercase" }}>{ext}</span>
                      </div>
                      <div>
                        <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Dung lượng</p>
                        <p style={{ margin: 0, color: "#555", fontWeight: 600, fontSize: 12 }}>{fmtSize(doc.size)}</p>
                      </div>
                    </div>
                    <div>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Trạng thái</p>
                      <span style={{ background: statusColor[doc.status] || "#eee", border: "2px solid #000", padding: "2px 8px", fontSize: 11, fontWeight: 900 }}>{statusLabel[doc.status] || doc.status}</span>
                    </div>
                    <div>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Upload bởi</p>
                      <p style={{ margin: 0, color: "#666", fontWeight: 600, fontSize: 12 }}>{doc.uploadedBy}</p>
                    </div>
                    <div>
                      <p style={{ margin: 0, fontSize: 10, fontWeight: 900, letterSpacing: 1, textTransform: "uppercase", color: "#666", marginBottom: 3 }}>Ngày upload</p>
                      <p style={{ margin: 0, color: "#666", fontWeight: 600, fontSize: 12 }}>{new Date(doc.createdAt).toLocaleDateString("vi-VN")}</p>
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
                      <button onClick={() => downloadDoc(doc._id, doc.originalName)} onMouseEnter={bH} onMouseLeave={bL} onMouseDown={bD} onMouseUp={bU}
                        style={{ border: "2px solid #000", background: "#fff", padding: "6px 12px", fontWeight: 800, cursor: "pointer", fontSize: 12, flex: 1, fontFamily: FONT, boxShadow: "3px 3px 0 #000", transition: "transform 0.08s, box-shadow 0.08s" }}>
                        Tải xuống
                      </button>
                      <button onClick={() => handleDeleteDoc(doc._id, selectedClass?._id)} disabled={deletingDocId === doc._id || confirmLoading}
                        onMouseEnter={dH} onMouseLeave={dL} onMouseDown={dD} onMouseUp={dU}
                        style={{ border: "2px solid #c00", background: "#fff0f0", color: "#900", boxShadow: "4px 4px 0 #8b0000", padding: "6px 12px", fontWeight: 800, cursor: "pointer", fontSize: 12, opacity: (deletingDocId === doc._id || confirmLoading) ? 0.5 : 1, transition: "transform 0.08s, box-shadow 0.08s" }}>
                        Xoá
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
        }
      </div>
    </>
  );
};

// ── Main CoursesTab ────────────────────────────────────────────
const CoursesTab = (props) => {
  const { courseLevel, setCourseLevel, selectedCourse, setSelectedCourse, selectedClass, setSelectedClass, fetchClasses, fetchMembers, fetchDocuments, setMemberTab, setMemberSearch, setClassDetailTab, classDetailTab } = props;

  const goToClasses = (course) => {
    setSelectedCourse(course);
    setCourseLevel("classes");
    fetchClasses(course._id);
  };

  const goToMembers = (cls) => {
    setSelectedClass(cls);
    setCourseLevel("members");
    setMemberTab("teacher");
    setMemberSearch("");
    setClassDetailTab("members");
    fetchMembers(cls._id);
    fetchDocuments(cls._id);
  };

  return (
    <div style={{ padding: 20 }}>
      {/* Breadcrumb */}
      {courseLevel !== "list" && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>
          <button onClick={() => { setCourseLevel("list"); setSelectedCourse(null); setSelectedClass(null); }}
            style={{ border: "2px solid #000", background: "#fff", padding: "5px 12px", fontWeight: 800, cursor: "pointer", fontSize: 12, boxShadow: "3px 3px 0 #000", fontFamily: FONT }}>
            <FontAwesomeIcon icon={faArrowLeft} /> Tất cả môn
          </button>
          {selectedCourse && <>
            <span style={{ color: "#aaa", fontWeight: 900 }}><FontAwesomeIcon icon={faChevronRight} /></span>
            <button onClick={() => { if (courseLevel === "members") { setCourseLevel("classes"); setSelectedClass(null); } }}
              style={{ border: "2px solid #000", background: courseLevel === "classes" ? "#ffe500" : "#fff", padding: "5px 12px", fontWeight: 800, cursor: courseLevel === "members" ? "pointer" : "default", fontSize: 12, boxShadow: "3px 3px 0 #000", fontFamily: FONT }}>
              {selectedCourse.code} — {selectedCourse.name}
            </button>
          </>}
          {courseLevel === "members" && selectedClass && <>
            <span style={{ color: "#aaa", fontWeight: 900 }}><FontAwesomeIcon icon={faChevronRight} /></span>
            <span style={{ border: "2px solid #000", background: "#ffe500", padding: "5px 12px", fontWeight: 800, fontSize: 12 }}>Lớp {selectedClass.code}</span>
          </>}
        </div>
      )}

      {courseLevel === "list" && <CoursesList {...props} goToClasses={goToClasses} />}
      {courseLevel === "classes" && selectedCourse && <ClassesList {...props} goToMembers={goToMembers} />}

      {courseLevel === "members" && selectedClass && (
        <>
          {/* Inner tab bar */}
          <div style={{ display: "flex", border: "3px solid #000", marginBottom: 20, background: "#f5f0e8" }}>
            {[["members", "Thành viên"], ["documents", "Tài liệu"]].map(([k, l]) => (
              <button key={k} onClick={() => setClassDetailTab(k)}
                style={{ border: "none", borderRight: "3px solid #000", background: classDetailTab === k ? "#fff" : "transparent", padding: "11px 24px", fontWeight: 900, cursor: "pointer", fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5, fontFamily: FONT, borderBottom: classDetailTab === k ? "3px solid #fff" : "none", marginBottom: classDetailTab === k ? "-3px" : "0" }}>
                {l}
              </button>
            ))}
            <div style={{ flex: 1 }} />
          </div>
          {classDetailTab === "members" && <MembersPanel {...props} />}
          {classDetailTab === "documents" && <DocumentsPanel {...props} />}
        </>
      )}
    </div>
  );
};

export default CoursesTab;