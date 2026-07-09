// =============================================================
//  scripts/mongo-init.js
//  Tự động chạy khi MongoDB khởi động lần đầu
// =============================================================

db = db.getSiblingDB('rag_chatbot');

print('');
print('╔══════════════════════════════════════════╗');
print('║   Khởi tạo database: rag_chatbot         ║');
print('╚══════════════════════════════════════════╝');

// ─────────────────────────────────────────────────────────────
// 1. TẠO USER CHO ỨNG DỤNG
// ─────────────────────────────────────────────────────────────
try {
  db.createUser({
    user: 'rag_app',
    pwd: 'rag_app_123',
    roles: [{ role: 'readWrite', db: 'rag_chatbot' }]
  });
  print('✅ [1/4] User rag_app đã tạo');
} catch(e) {
  print('⚠️  [1/4] User rag_app đã tồn tại, bỏ qua');
}

// ─────────────────────────────────────────────────────────────
// 2. TẠO COLLECTIONS
// ─────────────────────────────────────────────────────────────
print('');
print('📂 [2/4] Tạo collections...');

db.createCollection('users');
db.createCollection('courses');
db.createCollection('enrollments');
db.createCollection('teachings');
db.createCollection('documents');
db.createCollection('chat_sessions');
db.createCollection('chat_messages');
db.createCollection('model_configs');

print('   ✓ users');
print('   ✓ courses');
print('   ✓ enrollments');
print('   ✓ teachings');
print('   ✓ documents');
print('   ✓ chat_sessions');
print('   ✓ chat_messages');
print('   ✓ model_configs');

// ─────────────────────────────────────────────────────────────
// 3. TẠO INDEXES
// ─────────────────────────────────────────────────────────────
print('');
print('📑 [3/4] Tạo indexes...');

// users — tìm nhanh theo googleId và email
db.users.createIndex({ googleId: 1 }, { unique: true, name: 'idx_users_googleId' });
db.users.createIndex({ email: 1 },    { unique: true, name: 'idx_users_email' });
db.users.createIndex({ role: 1 },                    { name: 'idx_users_role' });
print('   ✓ users: googleId (unique), email (unique), role');

// courses — tìm nhanh theo mã môn
db.courses.createIndex({ code: 1 },     { unique: true, name: 'idx_courses_code' });
db.courses.createIndex({ isActive: 1 },              { name: 'idx_courses_isActive' });
print('   ✓ courses: code (unique), isActive');

// enrollments — tránh đăng ký trùng
db.enrollments.createIndex(
  { studentId: 1, courseId: 1 },
  { unique: true, name: 'idx_enrollments_student_course' }
);
db.enrollments.createIndex({ courseId: 1 }, { name: 'idx_enrollments_courseId' });
print('   ✓ enrollments: {studentId, courseId} (unique)');

// teachings — tránh phân công trùng
db.teachings.createIndex(
  { teacherId: 1, courseId: 1 },
  { unique: true, name: 'idx_teachings_teacher_course' }
);
print('   ✓ teachings: {teacherId, courseId} (unique)');

// documents — lọc tài liệu theo môn + trạng thái xử lý
db.documents.createIndex({ courseId: 1, status: 1 }, { name: 'idx_docs_course_status' });
db.documents.createIndex({ uploadedBy: 1 },           { name: 'idx_docs_uploader' });
print('   ✓ documents: {courseId, status}, uploadedBy');

// chat_sessions — load lịch sử chat (mới nhất trước)
db.chat_sessions.createIndex(
  { userId: 1, lastMessageAt: -1 },
  { name: 'idx_sessions_user_time' }
);
db.chat_sessions.createIndex({ courseId: 1 }, { name: 'idx_sessions_courseId' });
print('   ✓ chat_sessions: {userId, lastMessageAt}, courseId');

// chat_messages — lấy tin nhắn theo thứ tự thời gian
db.chat_messages.createIndex(
  { sessionId: 1, createdAt: 1 },
  { name: 'idx_messages_session_time' }
);
print('   ✓ chat_messages: {sessionId, createdAt}');

// model_configs — tìm model mặc định
db.model_configs.createIndex({ isDefault: 1 }, { name: 'idx_models_default' });
print('   ✓ model_configs: isDefault');

// ─────────────────────────────────────────────────────────────
// 4. DỮ LIỆU MẶC ĐỊNH
// ─────────────────────────────────────────────────────────────
print('');
print('🌱 [4/4] Chèn dữ liệu mặc định...');

// Model config Gemini Flash
db.model_configs.insertOne({
  name:         'Gemini 1.5 Flash (Mặc định)',
  provider:     'gemini',
  modelName:    'gemini-1.5-flash',
  temperature:  0.3,
  maxTokens:    2048,
  topK:         5,
  systemPrompt: 'Bạn là trợ giảng AI thông minh, hỗ trợ sinh viên học tập. Trả lời bằng tiếng Việt, rõ ràng và dễ hiểu, dựa trên tài liệu được cung cấp. Nếu không tìm thấy thông tin trong tài liệu, hãy nói rõ điều đó.',
  isDefault:    true,
  createdBy:    null,
  createdAt:    new Date(),
  updatedAt:    new Date()
});
print('   ✓ model_configs: Gemini 1.5 Flash (mặc định)');

// Model config Gemini Pro
db.model_configs.insertOne({
  name:         'Gemini 1.5 Pro (Thông minh hơn)',
  provider:     'gemini',
  modelName:    'gemini-1.5-pro',
  temperature:  0.2,
  maxTokens:    4096,
  topK:         8,
  systemPrompt: 'Bạn là trợ giảng AI chuyên sâu. Phân tích kỹ và trả lời chi tiết dựa trên tài liệu. Luôn trích dẫn tên file và số trang khi trả lời.',
  isDefault:    false,
  createdBy:    null,
  createdAt:    new Date(),
  updatedAt:    new Date()
});
print('   ✓ model_configs: Gemini 1.5 Pro');

// Admin user mẫu
db.users.insertOne({
  googleId:  'seed_admin_001',
  email:     'admin@ragchatbot.edu.vn',
  name:      'Quản Trị Viên',
  avatar:    null,
  role:      'admin',
  isActive:  true,
  createdAt: new Date(),
  updatedAt: new Date()
});
print('   ✓ users: admin@ragchatbot.edu.vn');

// ─────────────────────────────────────────────────────────────
// KẾT QUẢ CUỐI
// ─────────────────────────────────────────────────────────────
print('');
print('╔══════════════════════════════════════════╗');
print('║   ✅ Khởi tạo hoàn tất!                  ║');
print('╠══════════════════════════════════════════╣');

var cols = db.getCollectionNames();
cols.sort().forEach(function(name) {
  var docs = db[name].countDocuments();
  var idxs = db[name].getIndexes().length - 1; // trừ _id mặc định
  var line = '║  ' + name;
  while (line.length < 28) line += ' ';
  line += '│ docs: ' + docs + ' │ idx: ' + idxs;
  while (line.length < 43) line += ' ';
  line += '║';
  print(line);
});

print('╚══════════════════════════════════════════╝');
print('');
print('🔗 Kết nối: mongodb://rag_app:rag_app_123@localhost:27017/rag_chatbot');
print('🌐 GUI:     http://localhost:8081  (admin / admin123)');
print('');