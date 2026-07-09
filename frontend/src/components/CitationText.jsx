import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLink, faCopy, faCheck } from "@fortawesome/free-solid-svg-icons";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";

const FONT = "'Bricolage Grotesque', system-ui, Arial, sans-serif";

/**
 * Hàm hỗ trợ quét qua các React children để tìm, thu thập và loại bỏ [N].
 * Trả về { cleanedChildren, foundIds }
 */
const groupCitationsInBlock = (children) => {
  const foundIds = new Set();

  const processNode = (node) => {
    if (!node) return node;

    // Nếu là chuỗi, tìm và loại bỏ [N], đồng thời thu thập ID
    if (typeof node === "string") {
      const citeRegex = /\[(\d+)\]/g;
      let match;
      while ((match = citeRegex.exec(node)) !== null) {
        foundIds.add(parseInt(match[1], 10));
      }
      return node.replace(/\s*\[\d+\]/g, "");
    }

    // Nếu là React Element có children (strong, em, b...), xử lý đệ quy
    if (React.isValidElement(node) && node.props.children) {
      return React.cloneElement(node, {
        children: React.Children.map(node.props.children, processNode)
      });
    }

    return node;
  };

  const cleanedChildren = React.Children.map(children, processNode);
  return { cleanedChildren, foundIds: Array.from(foundIds).sort((a, b) => a - b) };
};

/**
 * Component hiển thị danh sách badge trích dẫn ở cuối một khối
 */
const BlockCitationFooter = ({ ids, sourceMap }) => {
  if (!ids || ids.length === 0) return null;
  return (
    <span style={{ display: "inline-flex", gap: 4, marginLeft: 8, verticalAlign: "baseline" }}>
      {ids.map(id => {
        const src = sourceMap[id];
        return src ? <CitationBadge key={id} id={id} source={src} /> : <span key={id} style={{ fontSize: 11, fontWeight: 800 }}>[{id}]</span>;
      })}
    </span>
  );
};

const CitationText = React.memo(({ text, sources = [], isStreaming = false }) => {
  const sourceMap = useMemo(() => {
    const map = {};
    sources.forEach((src, idx) => {
      const id = src.id || idx + 1;
      const fileName = src.file || "Tài liệu";
      const page = src.page !== undefined ? src.page : "";
      const label = page ? `${fileName} - Trang ${page}` : fileName;
      map[id] = { id, fileName, page, label };
    });
    return map;
  }, [sources]);

  const uniqueSources = useMemo(() => {
    const seen = new Set();
    const result = [];
    sources.forEach((src, idx) => {
      const fileName = src.file || "Tài liệu";
      const page = src.page !== undefined ? src.page : "";
      const label = page ? `${fileName} - Trang ${page}` : fileName;
      if (!seen.has(label)) {
        seen.add(label);
        result.push({ ...sourceMap[src.id || idx + 1], label });
      }
    });
    return result;
  }, [sources, sourceMap]);

  const components = {
    // Tự động gom nhóm citations cho mỗi đoạn văn
    p: ({ children }) => {
      const { cleanedChildren, foundIds } = groupCitationsInBlock(children);
      return (
        <div className="md-p" style={{ margin: "0 0 12px 0", fontSize: 14, fontWeight: 700, lineHeight: 1.7, wordBreak: "break-word" }}>
          <span style={{ display: "inline" }}>{cleanedChildren}</span>
          <BlockCitationFooter ids={foundIds} sourceMap={sourceMap} />
        </div>
      );
    },
    // Gom nhóm cho mỗi dòng danh sách
    li: ({ children }) => {
      const { cleanedChildren, foundIds } = groupCitationsInBlock(children);
      return (
        <li style={{ marginBottom: "6px", fontSize: 14, fontWeight: 700, lineHeight: 1.7 }}>
          <span style={{ display: "inline" }}>{cleanedChildren}</span>
          <BlockCitationFooter ids={foundIds} sourceMap={sourceMap} />
        </li>
      );
    },
    // Gom nhóm cho các tiêu đề
    h1: ({ children }) => {
      const { cleanedChildren, foundIds } = groupCitationsInBlock(children);
      return (
        <h1 style={{ fontSize: 22, fontWeight: 900, margin: "16px 0 10px", textDecoration: "underline", lineHeight: 1.3 }}>
          <span style={{ display: "inline" }}>{cleanedChildren}</span>
          <BlockCitationFooter ids={foundIds} sourceMap={sourceMap} />
        </h1>
      );
    },
    h2: ({ children }) => {
      const { cleanedChildren, foundIds } = groupCitationsInBlock(children);
      return <h2 style={{ fontSize: 20, fontWeight: 900, margin: "14px 0 8px" }}>{cleanedChildren}<BlockCitationFooter ids={foundIds} sourceMap={sourceMap} /></h2>;
    },
    h3: ({ children }) => {
      const { cleanedChildren, foundIds } = groupCitationsInBlock(children);
      return <h3 style={{ fontSize: 18, fontWeight: 900, margin: "12px 0 6px" }}>{cleanedChildren}<BlockCitationFooter ids={foundIds} sourceMap={sourceMap} /></h3>;
    },

    code: (props) => <NeoBrutalCodeBlock {...props} />,

    ul: ({ children }) => <ul style={{ listStyleType: "square", paddingLeft: "25px", margin: "10px 0" }}>{children}</ul>,
    ol: ({ children }) => <ol style={{ paddingLeft: "25px", margin: "10px 0" }}>{children}</ol>,

    blockquote: ({ children }) => (
      <blockquote style={{ borderLeft: "8px solid #ffe500", paddingLeft: "12px", margin: "12px 0", fontStyle: "italic", background: "#f9f9f9" }}>
        {children}
      </blockquote>
    ),
  };

  // Pre-process text to ensure headers have newlines before them
  // This handles cases where AI skips newlines between a citation and a header
  const processedText = useMemo(() => {
    if (!text) return "";
    let p = text;
    // Insert double newlines before headers if they don't have them
    p = p.replace(/([^\n])\s*(#{1,6}\s+)/g, "$1\n\n$2");

    // Thêm xuống dòng cho gạch đầu dòng (* hoặc -) nếu AI viết liền sau câu (. ? : ! ])
    p = p.replace(/([.!?:\]])\s+([*-]\s+)/g, "$1\n\n$2");

    // Thêm xuống dòng cho danh sách số (1. 2.) nếu AI viết liền sau câu
    p = p.replace(/([.!?:\]])\s+(\d+\.\s+)/g, "$1\n\n$2");

    return p;
  }, [text]);

  return (
    <div className="markdown-container" style={{ position: "relative" }}>
      <style>{`
        @keyframes blinkCursor {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        .markdown-container .md-p { display: block; margin-bottom: 12px; }
        .markdown-container li .md-p { display: inline; margin: 0; }
        .markdown-container p:last-child { margin-bottom: 0; }
      `}</style>

      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {processedText}
      </ReactMarkdown>

      {isStreaming && (
        <span style={{ display: "inline-block", width: 8, height: 16, background: "#000", animation: "blinkCursor 1s step-end infinite", verticalAlign: "text-bottom", marginLeft: 4, opacity: 0.8 }} />
      )}

      {/* Sources footer */}
      {uniqueSources.length > 0 && (
        <div style={{ marginTop: 16, paddingTop: 10, borderTop: "2px dashed #000", fontSize: 12, fontWeight: 600 }}>
          <span style={{ color: "#555", display: "flex", alignItems: "center", gap: 5, marginBottom: 8 }}>
            <FontAwesomeIcon icon={faLink} style={{ fontSize: 11 }} />
            Trích dẫn nguồn:
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {uniqueSources.map((src) => (
              <div key={src.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <CitationBadge id={src.id} source={src} disableTooltip={true} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#222", wordBreak: "break-all" }}>
                  {src.fileName} {src.page ? `(Trang ${src.page})` : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

const CitationBadge = ({ id, source, disableTooltip = false }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const badgeRef = useRef(null);
  const hideTimeout = useRef(null);

  const handleEnter = useCallback(() => {
    if (disableTooltip) return;
    clearTimeout(hideTimeout.current);
    setShowTooltip(true);
  }, [disableTooltip]);

  const handleLeave = useCallback(() => {
    hideTimeout.current = setTimeout(() => setShowTooltip(false), 150);
  }, []);

  useEffect(() => () => clearTimeout(hideTimeout.current), []);

  return (
    <span
      ref={badgeRef}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      tabIndex={0}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        verticalAlign: "super",
        fontSize: 10,
        fontWeight: 900,
        cursor: disableTooltip ? "default" : "pointer",
        margin: "0 2px",
      }}
    >
      <span style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        minWidth: 20,
        height: 18,
        padding: "0 4px",
        border: "2px solid #000",
        background: "#ffe500",
        fontWeight: 900,
        boxShadow: showTooltip ? "0 0 0 #000" : "1px 1px 0 #000",
        transform: showTooltip ? "translate(1px,1px)" : "none",
      }}>
        <FontAwesomeIcon icon={faLink} style={{ fontSize: 8 }} />
        {id}
      </span>

      {showTooltip && (
        <span style={{
          position: "absolute",
          bottom: "calc(100% + 6px)",
          left: "50%",
          transform: "translateX(-50%)",
          minWidth: 150,
          maxWidth: 250,
          padding: "6px 8px",
          border: "2px solid #000",
          background: "#1f1f1f",
          color: "#fff",
          boxShadow: "3px 3px 0 #000",
          zIndex: 50,
        }}>
          <p style={{ margin: 0, color: "#ffe500", fontSize: 10, fontWeight: 900 }}>NGUỒN [{id}]</p>
          <p style={{ margin: "2px 0 0 0", fontSize: 11 }}>{source.fileName}{source.page ? ` - Trang ${source.page}` : ""}</p>
        </span>
      )}
    </span>
  );
};

export const NeoBrutalCodeBlock = React.memo(({ inline, className, children, ...props }) => {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const language = match ? match[1] : "text";

  const isBlock = !inline && (match || String(children).includes("\n"));

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(String(children).replace(/\n$/, ""));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [children]);

  if (!isBlock) {
    return (
      <code className={className} {...props} style={{
        background: "#ffe500",
        border: "2px solid #000",
        padding: "2px 6px",
        fontWeight: 900,
        fontFamily: "'Courier New', monospace",
        boxShadow: "2px 2px 0 #000",
        display: "inline-block",
        lineHeight: 1.2
      }}>
        {children}
      </code>
    );
  }

  return (
    <div style={{
      border: "3px solid #000",
      boxShadow: "4px 4px 0 #000",
      position: "relative",
      margin: "16px 0",
      background: "#fff"
    }}>
      <div style={{
        background: "#f0f0f0",
        borderBottom: "3px solid #000",
        padding: "6px 12px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }}>
        <span style={{ fontSize: 12, fontWeight: 900, textTransform: "uppercase", letterSpacing: 1.2 }}>{language}</span>
        <button
          onClick={handleCopy}
          style={{
            background: copied ? "#b8ff9f" : "#ffe500",
            border: "2px solid #000",
            padding: "4px 10px",
            fontSize: 10,
            fontWeight: 900,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 4,
            boxShadow: "1px 1px 0 #000"
          }}
        >
          <FontAwesomeIcon icon={copied ? faCheck : faCopy} />
          {copied ? "COPIED" : "COPY"}
        </button>
      </div>
      <SyntaxHighlighter
        PreTag="div"
        customStyle={{ margin: 0, padding: 12, background: "#fff", fontSize: 13, fontFamily: "'Courier New', monospace" }}
        {...props}
      >
        {String(children).replace(/\n$/, "")}
      </SyntaxHighlighter>
    </div>
  );
});

export default CitationText;
