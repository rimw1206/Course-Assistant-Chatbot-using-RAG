import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const NAV_LINKS = ["Tính năng", "Cách hoạt động", "FAQ"];

const FEATURES = [
  {
    icon: "🧠",
    color: "#FFE500",
    title: "AI hiểu ngữ cảnh",
    desc: "Hệ thống RAG phân tích tài liệu môn học và trả lời chính xác theo nội dung giảng viên cung cấp, không hallucinate.",
  },
  {
    icon: "📄",
    color: "#B8FF9F",
    title: "Upload tài liệu dễ dàng",
    desc: "Hỗ trợ slide PDF, giáo trình, đề cương. Chỉ cần upload — hệ thống tự động xử lý và lập chỉ mục.",
  },
  {
    icon: "💬",
    color: "#FF9EEF",
    title: "Chat theo ngữ cảnh",
    desc: "Lịch sử hội thoại được lưu lại. Chatbot nhớ cuộc trò chuyện và trả lời nhất quán trong suốt phiên học.",
  },
  {
    icon: "⚡",
    color: "#9EF0FF",
    title: "Phản hồi tức thì",
    desc: "Không cần chờ giảng viên phản hồi. Học sinh hỏi bất cứ lúc nào, nhận câu trả lời ngay lập tức 24/7.",
  },
];

const STEPS = [
  { num: "01", title: "Giảng viên upload tài liệu", desc: "Tải lên slide, PDF, đề cương môn học lên hệ thống." },
  { num: "02", title: "AI xử lý & lập chỉ mục", desc: "Hệ thống tự động chia nhỏ, embed và lưu vào Vector Database." },
  { num: "03", title: "Sinh viên đặt câu hỏi", desc: "Chat trực tiếp với IntelliTutor bằng ngôn ngữ tự nhiên." },
  { num: "04", title: "Nhận câu trả lời chính xác", desc: "AI tìm kiếm tài liệu liên quan rồi tổng hợp câu trả lời từ Gemini." },
];

const FAQS = [
  {
    q: "IntelliTutor có miễn phí không?",
    a: "Có. Hệ thống hiện đang trong giai đoạn phát triển và hoàn toàn miễn phí cho sinh viên tham gia thử nghiệm.",
  },
  {
    q: "Chatbot trả lời sai thì sao?",
    a: "Mọi câu trả lời đều kèm trích dẫn nguồn từ tài liệu gốc. Nếu thông tin không có trong tài liệu, hệ thống sẽ thông báo rõ.",
  },
  {
    q: "Hỗ trợ những định dạng tài liệu nào?",
    a: "Hiện hỗ trợ PDF, PPTX, và DOCX. Hỗ trợ thêm định dạng khác sẽ được cập nhật trong các phiên bản tiếp theo.",
  },
];

const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";

const Card = ({ children, style = {}, ...props }) => (
  <div
    {...props}
    style={{
      backgroundColor: "#fff",
      border: "3px solid #000",
      boxShadow: "6px 6px 0 #000",
      padding: "28px 24px",
      ...style,
    }}
  >
    {children}
  </div>
);

const LandingPage = () => {
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < 900;
  });
  const [heroReady, setHeroReady] = useState(false);
  const [revealedSections, setRevealedSections] = useState({
    features: false,
    steps: false,
    faq: false,
    cta: false,
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setHeroReady(true), 80);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const key = entry.target.getAttribute("data-reveal-section");
          if (!key) return;
          setRevealedSections((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.2, rootMargin: "0px 0px -10% 0px" }
    );

    const nodes = document.querySelectorAll("[data-reveal-section]");
    nodes.forEach((node) => observer.observe(node));

    return () => observer.disconnect();
  }, []);

  const heroMotion = (delay = 0) => ({
    opacity: heroReady ? 1 : 0,
    transform: heroReady ? "translateY(0)" : "translateY(26px)",
    transition: `opacity 600ms ease ${delay}ms, transform 600ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
  });

  const revealMotion = (section, delay = 0) => ({
    opacity: revealedSections[section] ? 1 : 0,
    transform: revealedSections[section] ? "translateY(0)" : "translateY(34px)",
    transition: `opacity 650ms ease ${delay}ms, transform 650ms cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
  });

  const handleStart = () => navigate("/login");

  const btnHover = (e) => {
    e.currentTarget.style.transform = "translate(-3px, -3px)";
    e.currentTarget.style.boxShadow = "9px 9px 0 #000";
  };
  const btnLeave = (e) => {
    e.currentTarget.style.transform = "translate(0, 0)";
    e.currentTarget.style.boxShadow = "5px 5px 0 #000";
  };
  const btnDown = (e) => {
    e.currentTarget.style.transform = "translate(3px, 3px)";
    e.currentTarget.style.boxShadow = "2px 2px 0 #000";
  };
  const btnUp = (e) => {
    e.currentTarget.style.transform = "translate(-3px, -3px)";
    e.currentTarget.style.boxShadow = "9px 9px 0 #000";
  };

  const blockHover = (e) => {
    e.currentTarget.style.transform = "translate(-4px, -4px)";
    e.currentTarget.style.boxShadow = "6px 6px 0 #000";
    e.currentTarget.style.zIndex = "2";
  };
  const blockLeave = (e) => {
    e.currentTarget.style.transform = "translate(0, 0)";
    e.currentTarget.style.boxShadow = "none";
    e.currentTarget.style.zIndex = "1";
  };

  const stepHover = (e) => {
    e.currentTarget.style.transform = "translate(-4px, -4px)";
    e.currentTarget.style.boxShadow = "10px 10px 0 #000";
  };
  const stepLeave = (e) => {
    e.currentTarget.style.transform = "translate(0, 0)";
    e.currentTarget.style.boxShadow = "6px 6px 0 #000";
  };

  return (
    <div style={{ fontFamily: FONT, backgroundColor: "#F5F0E8", color: "#000", overflowX: "hidden" }}>
      <style>{`
        @keyframes lpFloat {
          0%, 100% { transform: translateY(0) rotate(-2deg); }
          50% { transform: translateY(-10px) rotate(-1deg); }
        }
        @keyframes lpFloatAlt {
          0%, 100% { transform: translateY(0) rotate(2deg); }
          50% { transform: translateY(10px) rotate(3deg); }
        }
        @keyframes lpPulse {
          0%, 100% { box-shadow: 5px 5px 0 #000; }
          50% { box-shadow: 9px 9px 0 #000; }
        }
      `}</style>

      {/* ── NAVBAR ── */}
      <nav style={{
        position: "sticky",
        top: 0,
        zIndex: 100,
        backgroundColor: "#FFE500",
        borderBottom: "3px solid #000",
        padding: isMobile ? "10px 14px" : "0 40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: isMobile ? "auto" : "60px",
        boxShadow: "0 3px 0 #000",
        gap: "12px",
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "22px" }}>🎓</span>
          <span style={{ fontWeight: 800, fontSize: "18px", letterSpacing: "-0.5px" }}>IntelliTutor</span>
        </div>

        {/* Links */}
        <div style={{ display: isMobile ? "none" : "flex", gap: "32px" }}>
          {NAV_LINKS.map((l) => (
            <a key={l} href={`#${l}`} style={{
              fontWeight: 700,
              fontSize: "14px",
              color: "#000",
              textDecoration: "none",
              letterSpacing: "0.3px",
            }}
              onMouseEnter={(e) => (e.target.style.textDecoration = "underline")}
              onMouseLeave={(e) => (e.target.style.textDecoration = "none")}
            >{l}</a>
          ))}
        </div>

        {/* CTA */}
        <button
          onClick={handleStart}
          onMouseEnter={btnHover} onMouseLeave={btnLeave}
          onMouseDown={btnDown} onMouseUp={btnUp}
          style={{
            backgroundColor: "#000",
            color: "#FFE500",
            border: "3px solid #000",
            boxShadow: "5px 5px 0 #000",
            padding: isMobile ? "6px 12px" : "8px 20px",
            fontSize: isMobile ? "12px" : "13px",
            fontWeight: 800,
            cursor: "pointer",
            letterSpacing: "0.5px",
            transition: "transform 0.08s, box-shadow 0.08s",
            fontFamily: FONT,
            borderRadius: 0,
          }}
        >{isMobile ? "Bắt đầu" : "Bắt đầu ngay →"}</button>
      </nav>

      {/* ── HERO ── */}
      <section style={{
        minHeight: "92vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "60px 24px",
        backgroundImage: "radial-gradient(circle, #00000015 1px, transparent 1px)",
        backgroundSize: "22px 22px",
        position: "relative",
      }}>
        {/* Decorative tags */}
        <div style={{
          display: isMobile ? "none" : "block",
          position: "absolute", top: "32px", left: "40px",
          backgroundColor: "#FF3B3B", color: "#fff",
          border: "3px solid #000", boxShadow: "4px 4px 0 #000",
          padding: "5px 14px", fontSize: "11px", fontWeight: 900,
          letterSpacing: "2px", textTransform: "uppercase",
          transform: "rotate(-2deg)", userSelect: "none",
          animation: "lpFloat 3.5s ease-in-out infinite",
        }}>rag powered</div>

        <div style={{
          display: isMobile ? "none" : "block",
          position: "absolute", bottom: "60px", right: "60px",
          backgroundColor: "#B8FF9F", color: "#000",
          border: "3px solid #000", boxShadow: "4px 4px 0 #000",
          padding: "5px 14px", fontSize: "11px", fontWeight: 900,
          letterSpacing: "2px", textTransform: "uppercase",
          transform: "rotate(2deg)", userSelect: "none",
          animation: "lpFloatAlt 4s ease-in-out infinite",
        }}>Gemini</div>

        <div style={{ maxWidth: "780px", width: "100%", textAlign: "center", ...heroMotion(0) }}>
          {/* Badge */}
          <div style={{
            display: "inline-block",
            backgroundColor: "#FFE500",
            border: "3px solid #000",
            padding: "6px 16px",
            fontSize: "12px",
            fontWeight: 800,
            letterSpacing: "2px",
            textTransform: "uppercase",
            marginBottom: "28px",
            boxShadow: "4px 4px 0 #000",
            ...heroMotion(90),
          }}>Gia sư AI dành cho sinh viên</div>

          {/* Headline */}
          <h1 style={{
            fontSize: "clamp(48px, 8vw, 88px)",
            fontWeight: 900,
            lineHeight: 1.0,
            letterSpacing: "-3px",
            textTransform: "uppercase",
            margin: "0 0 12px",
            ...heroMotion(180),
          }}>
            Học thông minh<br />
            <span style={{
              backgroundColor: "#FFE500",
              padding: "0 8px",
              marginTop: "3px",
              display: "inline-block",
            }}>hơn mỗi ngày</span>
          </h1>

          {/* Sub */}
          <p style={{
            fontSize: "18px",
            fontWeight: 600,
            color: "#444",
            maxWidth: "520px",
            margin: "20px auto 40px",
            lineHeight: 1.6,
            ...heroMotion(260),
          }}>
            IntelliTutor là chatbot trợ giảng dựa trên AI, giúp sinh viên{" "}
            <strong style={{ color: "#000" }}>hỏi đáp chính xác</strong> từ tài liệu môn học bất cứ lúc nào.
          </p>

          {/* CTAs */}
          <div style={{ display: "flex", gap: "16px", justifyContent: "center", flexWrap: "wrap", ...heroMotion(340) }}>
            <button
              onClick={handleStart}
              onMouseEnter={btnHover} onMouseLeave={btnLeave}
              onMouseDown={btnDown} onMouseUp={btnUp}
              style={{
                backgroundColor: "#000", color: "#FFE500",
                border: "3px solid #000", boxShadow: "5px 5px 0 #000",
                padding: "16px 36px", fontSize: "16px", fontWeight: 900,
                cursor: "pointer", letterSpacing: "0.3px",
                transition: "transform 0.08s, box-shadow 0.08s",
                fontFamily: FONT, borderRadius: 0,
              }}
            >Dùng thử miễn phí</button>

            <a
              href="#Cách hoạt động"
              style={{
                backgroundColor: "#fff", color: "#000",
                border: "3px solid #000", boxShadow: "5px 5px 0 #000",
                padding: "16px 36px", fontSize: "16px", fontWeight: 900,
                cursor: "pointer", letterSpacing: "0.3px",
                textDecoration: "none", display: "inline-block",
                fontFamily: FONT,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = "translate(-3px,-3px)"; e.currentTarget.style.boxShadow = "9px 9px 0 #000"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "5px 5px 0 #000"; }}
            >Xem cách hoạt động</a>
          </div>



          {/* Stats strip */}
          <div style={{
            display: "flex",
            justifyContent: "center",
            marginTop: "60px",
            ...heroMotion(420),
          }}>
            <div style={{
              display: "flex",
              flexDirection: isMobile ? "column" : "row",
              width: "min(760px, 100%)",
              border: "3px solid #000",
              boxShadow: "5px 5px 0 #000",
              overflow: "hidden",
              animation: "lpPulse 3.2s ease-in-out infinite",
            }}>
              {[
                { num: "24/7", label: "Luôn sẵn sàng" },
                { num: "RAG", label: "Không hallucinate" },
                { num: "∞", label: "Câu hỏi miễn phí" },
              ].map((s, i) => (
                <div key={i} style={{
                  flex: 1,
                  backgroundColor: i === 1 ? "#FFE500" : "#fff",
                  borderRight: !isMobile && i < 2 ? "3px solid #000" : "none",
                  borderBottom: isMobile && i < 2 ? "3px solid #000" : "none",
                  padding: "18px 16px",
                  textAlign: "center",
                  minWidth: 0,
                }}>
                  <div style={{ fontSize: "28px", fontWeight: 900 }}>{s.num}</div>
                  <div style={{ fontSize: "12px", fontWeight: 700, color: "#555", letterSpacing: "1px", textTransform: "uppercase" }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section id="Tính năng" data-reveal-section="features" style={{
        padding: "100px 24px",
        borderTop: "3px solid #000",
        backgroundColor: "#fff",
      }}>
        <div style={{ maxWidth: "1080px", margin: "0 auto", ...revealMotion("features", 0) }}>
          <div style={{ marginBottom: "56px" }}>
            <div style={{
              display: "inline-block",
              backgroundColor: "#FFE500",
              border: "3px solid #000",
              padding: "4px 14px",
              fontSize: "11px",
              fontWeight: 900,
              letterSpacing: "2px",
              textTransform: "uppercase",
              marginBottom: "16px",
              boxShadow: "3px 3px 0 #000",
            }}>Tính năng</div>
            <h2 style={{
              fontSize: "clamp(32px, 5vw, 52px)",
              fontWeight: 900,
              letterSpacing: "-2px",
              textTransform: "uppercase",
              margin: 0,
              lineHeight: 1.05,
            }}>Mọi thứ bạn cần<br />để học tốt hơn</h2>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: isMobile ? "1fr" : "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "0",
          }}>
            {FEATURES.map((f, i) => (
              <div
                key={i}
                onMouseEnter={blockHover}
                onMouseLeave={blockLeave}
                style={{
                  backgroundColor: "#F5F0E8",
                  border: "3px solid #000",
                  borderRight: isMobile ? "3px solid #000" : i < FEATURES.length - 1 ? "none" : "3px solid #000",
                  borderBottom: "3px solid #000",
                  padding: "32px 28px",
                  position: "relative",
                  transition: "transform 0.12s ease, box-shadow 0.12s ease",
                  ...revealMotion("features", 110 + i * 90),
                }}
              >
                <div style={{
                  width: "52px", height: "52px",
                  backgroundColor: f.color,
                  border: "3px solid #000",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "24px",
                  marginBottom: "20px",
                  boxShadow: "3px 3px 0 #000",
                }}>{f.icon}</div>
                <h3 style={{ fontSize: "18px", fontWeight: 800, margin: "0 0 10px", letterSpacing: "-0.5px" }}>{f.title}</h3>
                <p style={{ fontSize: "14px", color: "#555", lineHeight: 1.6, margin: 0, fontWeight: 500 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="Cách hoạt động" data-reveal-section="steps" style={{
        padding: "100px 24px",
        borderTop: "3px solid #000",
        backgroundImage: "radial-gradient(circle, #00000015 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}>
        <div style={{ maxWidth: "1080px", margin: "0 auto", ...revealMotion("steps", 0) }}>
          <div style={{ marginBottom: "56px" }}>
            <div style={{
              display: "inline-block",
              backgroundColor: "#9EF0FF",
              border: "3px solid #000",
              padding: "4px 14px",
              fontSize: "11px",
              fontWeight: 900,
              letterSpacing: "2px",
              textTransform: "uppercase",
              marginBottom: "16px",
              boxShadow: "3px 3px 0 #000",
            }}>Cách hoạt động</div>
            <h2 style={{
              fontSize: "clamp(32px, 5vw, 52px)",
              fontWeight: 900,
              letterSpacing: "-2px",
              textTransform: "uppercase",
              margin: 0,
              lineHeight: 1.05,
            }}>Chỉ 4 bước<br />là xong</h2>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "24px",
          }}>
            {STEPS.map((s, i) => (
              <Card
                key={i}
                style={{
                  position: "relative",
                  overflow: "hidden",
                  transition: "transform 0.12s ease, box-shadow 0.12s ease",
                  ...revealMotion("steps", 120 + i * 90),
                }}
                onMouseEnter={stepHover}
                onMouseLeave={stepLeave}
              >
                <div style={{
                  fontSize: "64px",
                  fontWeight: 900,
                  color: "#f0ebe0",
                  position: "absolute",
                  top: "-10px",
                  right: "16px",
                  lineHeight: 1,
                  userSelect: "none",
                  pointerEvents: "none",
                }}>{s.num}</div>
                <div style={{
                  display: "inline-block",
                  backgroundColor: "#FFE500",
                  border: "2px solid #000",
                  padding: "2px 10px",
                  fontSize: "12px",
                  fontWeight: 900,
                  marginBottom: "14px",
                }}>{s.num}</div>
                <h3 style={{ fontSize: "17px", fontWeight: 800, margin: "0 0 10px", letterSpacing: "-0.3px" }}>{s.title}</h3>
                <p style={{ fontSize: "14px", color: "#555", lineHeight: 1.6, margin: 0, fontWeight: 500 }}>{s.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="FAQ" data-reveal-section="faq" style={{
        padding: "100px 24px",
        borderTop: "3px solid #000",
        backgroundColor: "#fff",
      }}>
        <div style={{ maxWidth: "720px", margin: "0 auto", ...revealMotion("faq", 0) }}>
          <div style={{ marginBottom: "48px" }}>
            <div style={{
              display: "inline-block",
              backgroundColor: "#FF9EEF",
              border: "3px solid #000",
              padding: "4px 14px",
              fontSize: "11px",
              fontWeight: 900,
              letterSpacing: "2px",
              textTransform: "uppercase",
              marginBottom: "16px",
              boxShadow: "3px 3px 0 #000",
            }}>FAQ</div>
            <h2 style={{
              fontSize: "clamp(32px, 5vw, 48px)",
              fontWeight: 900,
              letterSpacing: "-2px",
              textTransform: "uppercase",
              margin: 0,
            }}>Câu hỏi<br />thường gặp</h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
            {FAQS.map((f, i) => (
              <div
                key={i}
                onMouseEnter={blockHover}
                onMouseLeave={blockLeave}
                style={{
                  border: "3px solid #000",
                  borderBottom: i < FAQS.length - 1 ? "none" : "3px solid #000",
                  padding: "24px 28px",
                  backgroundColor: i % 2 === 0 ? "#F5F0E8" : "#fff",
                  position: "relative",
                  transition: "transform 0.12s ease, box-shadow 0.12s ease",
                  ...revealMotion("faq", 110 + i * 80),
                }}
              >
                <p style={{ fontSize: "16px", fontWeight: 800, margin: "0 0 10px" }}>Q. {f.q}</p>
                <p style={{ fontSize: "14px", color: "#555", margin: 0, fontWeight: 500, lineHeight: 1.65 }}>{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section data-reveal-section="cta" style={{
        padding: "80px 24px",
        borderTop: "3px solid #000",
        backgroundColor: "#FFE500",
        textAlign: "center",
        ...revealMotion("cta", 0),
      }}>
        <h2 style={{
          fontSize: "clamp(36px, 6vw, 64px)",
          fontWeight: 900,
          letterSpacing: "-2px",
          textTransform: "uppercase",
          margin: "0 0 16px",
          lineHeight: 1.05,
          ...revealMotion("cta", 120),
        }}>Sẵn sàng học<br />thông minh hơn?</h2>
        <button
          onClick={handleStart}
          onMouseEnter={btnHover} onMouseLeave={btnLeave}
          onMouseDown={btnDown} onMouseUp={btnUp}
          style={{
            backgroundColor: "#000", color: "#FFE500",
            border: "3px solid #000", boxShadow: "5px 5px 0 #000",
            padding: "18px 48px", fontSize: "17px", fontWeight: 900,
            cursor: "pointer", letterSpacing: "0.3px",
            transition: "transform 0.08s, box-shadow 0.08s",
            fontFamily: FONT, borderRadius: 0,
            ...revealMotion("cta", 200),
          }}
        >🎓 Bắt đầu với IntelliTutor</button>
      </section>

      {/* ── FOOTER ── */}
      <footer style={{
        borderTop: "3px solid #000",
        backgroundColor: "#000",
        color: "#FFE500",
        padding: "28px 40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "12px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "18px" }}>🎓</span>
          <span style={{ fontWeight: 800, fontSize: "16px" }}>IntelliTutor</span>
          <span style={{ color: "#888", fontSize: "13px", marginLeft: "8px" }}>— Course Assistant Chatbot</span>
        </div>
        <span style={{ fontSize: "12px", color: "#666", fontWeight: 600 }}>© 2026 · Powered by Nhóm 7</span>
      </footer>

    </div>
  );
};

export default LandingPage;
