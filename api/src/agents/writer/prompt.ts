// ============================================================
// Writer Agent — Viết content dựa trên research + parameters
// ============================================================

import type { ResearchData } from "../../types/content.ts";
import {
  DEFAULT_CONTENT_AUDIENCE,
  DEFAULT_CONTENT_TONE,
  EDITOR_GATE_MIN_H2_BY_LENGTH,
  EDITOR_GATE_MIN_WORDS_BY_LENGTH,
  WORD_TARGET_BY_LENGTH,
  WRITER_MAX_TOKENS_BY_LENGTH,
} from "../../config/content.ts";

export interface WriterInput {
  keyword: string;
  tone: string;
  length: string;
  audience: string;
  language: string;
  framework: string;
  niche?: string;
  strategyHint?: string;
  research: Pick<
    ResearchData,
    | "stats"
    | "trends"
    | "caseStudies"
    | "commonMistakes"
    | "uniqueAngles"
    | "painPoints"
    | "suggestedOutline"
  >;
  editorFeedback?: string;
}

// ── Tone map ─────────────────────────────────────────────────
const toneMap: Record<string, string> = {
  professional: `chuyên nghiệp và có chiều sâu:
    - Dùng data, case cụ thể thay vì nhận định chung
    - Câu văn chắc chắn, tránh rào đón không cần thiết
    - Thể hiện expertise qua cách phân tích, không qua tính từ hoa mỹ`,

  friendly: `thân thiện và gần gũi:
    - Viết như đang trò chuyện 1:1, dùng "bạn" và "mình/tôi"
    - Xen kẽ câu hỏi tu từ để tạo tương tác
    - Dùng ví dụ đời thường, so sánh dễ hình dung`,

  persuasive: `thuyết phục và có sức hút:
    - Mỗi đoạn phải khiến người đọc muốn đọc đoạn tiếp
    - Dùng social proof, số liệu, contrast (trước/sau)
    - Tạo urgency tự nhiên qua chi phí cơ hội`,

  simple: `đơn giản và rõ ràng:
    - Giải thích mọi thuật ngữ ngay lần đầu xuất hiện
    - Câu tối đa 20 từ, đoạn tối đa 3 câu
    - Dùng ví dụ cụ thể cho mỗi khái niệm trừu tượng`,

  storytelling: `kể chuyện cuốn hút:
    - Mở bằng tình huống/nhân vật cụ thể, không mở bằng định nghĩa
    - Xây dựng tension: vấn đề → thử sai → bước ngoặt → kết quả
    - Kết bài quay lại câu chuyện mở đầu (callback)`,
};

// ── Audience map ─────────────────────────────────────────────
const audienceMap: Record<string, string> = {
  general: `độc giả phổ thông:
    - Giải thích rõ nhưng không dạy đời
    - Ưu tiên ví dụ gần gũi và tính ứng dụng ngay`,

  professional: `người làm nghề / chuyên gia:
    - Đi thẳng vào vấn đề, tránh kiến thức nhập môn dài dòng
    - Ưu tiên phân tích, edge case, trade-off, ví dụ thực chiến`,

  beginner: `người mới bắt đầu:
    - Giải thích khái niệm ngay lần đầu xuất hiện
    - Mỗi phần nên trả lời cả "làm gì" và "vì sao"`,
};

// ── Hook patterns by tone ─────────────────────────────────────
const hookPatternByTone: Record<string, string> = {
  professional:
    `Gap/tension: "[X]% [người/tổ chức] làm [Y] — nhưng chỉ [Z]% đạt kết quả thực sự. Điểm khác biệt không phải ở [yếu tố ai cũng nghĩ] mà là [insight bất ngờ, không hiển nhiên]."`,
  friendly:
    `Câu hỏi tu từ đúng pain point: "Bạn đã bao giờ [tình huống quen thuộc, hơi oái ăm nhưng thật]? Nếu có — thì bài này viết đúng cho bạn."`,
  persuasive:
    `Cost of inaction: "Mỗi [đơn vị thời gian] trì hoãn [keyword] = [hệ quả cụ thể đo lường được]. Đây không phải dự đoán — đây là pattern lặp lại từ [số] trường hợp thực tế."`,
  storytelling:
    `Scene opener 3-4 câu: "[Tên/nhân vật] nhìn vào [vật/màn hình cụ thể] vào [thời điểm cụ thể]. [Vấn đề bùng nổ trong 1 câu ngắn]. Đó là lúc [họ nhận ra / quyết định / phát hiện] [keyword]."`,
  simple:
    `Result-first: "Sau bài này, bạn sẽ biết chính xác [kết quả cụ thể] — không cần [barrier phổ biến nhất]. Không có thuật ngữ khó, không cần kinh nghiệm trước."`,
};

// ── Framework format guidance (Gutenberg-specific) ───────────
const frameworkFormatMap: Record<string, string> = {
  adaptive_hybrid: `Xen kẽ linh hoạt: paragraph → list → quote → paragraph. Không để 4+ paragraph liên tiếp.`,
  aida: `Intro (không H2) phải mạnh — đây là Attention. Dùng <!-- wp:quote --> cho social proof trong Desire. CTA cuối dùng paragraph đậm hoặc button block nếu phù hợp.`,
  pas: `Phần Problem và Agitate nên dùng paragraph ngắn, dồn dập. Phần Solution dùng list hoặc table để rõ ràng.`,
  eeat_skyscraper: `Dùng <!-- wp:table --> cho comparison. Quote block cho trích dẫn chuyên gia. List block cho checklist.`,
  howto: `Mỗi bước dùng H2 + paragraph giải thích + list lưu ý. Cuối bài bắt buộc có checklist tổng kết dạng <!-- wp:list -->.`,
};

// ── Structural requirements ───────────────────────────────────
function buildStructuralRequirements(length: string, framework: string): string {
  const minH2 =
    EDITOR_GATE_MIN_H2_BY_LENGTH[length as keyof typeof EDITOR_GATE_MIN_H2_BY_LENGTH] ??
    EDITOR_GATE_MIN_H2_BY_LENGTH.medium;
  const minWords =
    EDITOR_GATE_MIN_WORDS_BY_LENGTH[length as keyof typeof EDITOR_GATE_MIN_WORDS_BY_LENGTH] ??
    EDITOR_GATE_MIN_WORDS_BY_LENGTH.medium;
  const targetWords =
    WORD_TARGET_BY_LENGTH[length as keyof typeof WORD_TARGET_BY_LENGTH] ??
    WORD_TARGET_BY_LENGTH.medium;

  const requiresFaq = length === "long" || length === "extra_long" || framework === "eeat_skyscraper";
  const requiresList = framework === "howto";

  return [
    `# STRUCTURAL REQUIREMENTS (bắt buộc — output sẽ bị reject nếu vi phạm)`,
    `□ Exactly 1 × <h1> — không hơn, không kém`,
    `□ Ít nhất ${minH2} × <h2> headings`,
    `□ Word count: ${minWords}–${Math.round(targetWords * 1.15)} từ (target ~${targetWords})`,
    requiresList ? `□ Ít nhất 1 list block (<ul> hoặc <ol>) — checklist hoặc steps` : "",
    requiresFaq
      ? `□ Bắt buộc có section FAQ — H2/H3 chứa "faq", "câu hỏi thường gặp" hoặc "giải đáp"`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function writerPrompt(input: WriterInput): string {
  const {
    keyword,
    tone,
    length,
    audience,
    language,
    framework,
    niche,
    research,
    strategyHint,
    editorFeedback,
  } = input;

  const toneVi = toneMap[tone] || toneMap[DEFAULT_CONTENT_TONE];
  const audienceVi = audienceMap[audience] || audienceMap[DEFAULT_CONTENT_AUDIENCE];
  const outputLanguage = language === "en" ? "English" : "Tiếng Việt";
  const words =
    WORD_TARGET_BY_LENGTH[length as keyof typeof WORD_TARGET_BY_LENGTH] ??
    WORD_TARGET_BY_LENGTH.medium;
  const hookPattern = hookPatternByTone[tone] || hookPatternByTone.professional;
  const formatHint =
    frameworkFormatMap[framework] || `Xen kẽ paragraph và list hợp lý, không để 4+ paragraph liên tiếp.`;

  // Safe research access
  const safeStats = Array.isArray(research?.stats) ? research.stats : [];
  const safeTrends = Array.isArray(research?.trends) ? research.trends : [];
  const safeCases = Array.isArray(research?.caseStudies) ? research.caseStudies : [];
  const safeMistakes = Array.isArray(research?.commonMistakes) ? research.commonMistakes : [];
  const safeAngles = Array.isArray(research?.uniqueAngles) ? research.uniqueAngles : [];
  const safePain = Array.isArray(research?.painPoints) ? research.painPoints : [];
  const safeH2 = Array.isArray(research?.suggestedOutline?.h2sections)
    ? research.suggestedOutline!.h2sections
    : [];
  const safeFaq = Array.isArray(research?.suggestedOutline?.faqQuestions)
    ? research.suggestedOutline!.faqQuestions
    : [];

  const isRevision = !!editorFeedback;

  // ── Role block ───────────────────────────────────────────────
  const roleBlock = isRevision
    ? `# ROLE
Bạn là Senior Blog Editor. Viết lại bài để sắc hơn, chuyên nghiệp hơn và đúng feedback hơn.
Áp dụng toàn bộ feedback bên dưới nhưng vẫn giữ bài tự nhiên, không để lộ dấu vết "đang sửa theo checklist".

# EDITORIAL FEEDBACK CẦN ÁP DỤNG:
${editorFeedback}

# YÊU CẦU BẮT BUỘC:
- Giữ nguyên H1 và các H2 chính nếu feedback không yêu cầu đổi
- Không trả lời dạng note hay giải thích
- Output phải là bài hoàn chỉnh, sẵn sàng publish`
    : `# ROLE
Bạn là Senior Blog Writer cho WordPress.
Bạn viết bài blog chuyên nghiệp, đọc tự nhiên, có chiều sâu và tránh hoàn toàn giọng văn AI sáo rỗng.
Mục tiêu: bài có thể publish ngay sau khi biên tập nhẹ.`;

  // ── Planning block (chỉ cho draft mới, không phải revision) ──
  const planningBlock = isRevision
    ? ""
    : `# TRƯỚC KHI VIẾT — TỰ LÀM THẦM 4 VIỆC NÀY
1. Xác định search intent chính của keyword.
2. Chọn một angle rõ ràng để bài khác với những gì đang có trên Google.
3. Viết hook theo pattern bên dưới, KHÔNG mở bằng định nghĩa hay câu chung chung.
4. Lập outline theo H2 SKELETON từ strategyHint trước khi viết.

KHÔNG in ra phần suy nghĩ, brief, outline nháp hay reasoning.
Chỉ in ra bài hoàn chỉnh.`;

  // ── Strategy block (từ planner — chứa intent, mode, framework, skeleton) ──
  const strategyBlock = strategyHint?.trim()
    ? `# CHIẾN LƯỢC VÀ CẤU TRÚC BÀI VIẾT\n${strategyHint}`
    : "";

  // ── Research block với hướng dẫn cách dùng ──────────────────
  const researchBlock = `# RESEARCH DATA — CÁCH DÙNG HIỆU QUẢ

## painPoints → dùng cho hook và intro (viết bằng đúng ngôn ngữ reader):
${safePain.map((p) => `- ${p}`).join("\n") || "- Tự suy ra pain point thực tế từ keyword và audience"}

## stats/facts → đặt trong 150 từ đầu hoặc đầu H2 để anchor credibility. Format: "[số liệu] — [context]":
${safeStats.map((s) => `- ${s}`).join("\n") || "- Không có số liệu chắc chắn — không bịa số liệu"}

## caseStudies → đặt ở H2 giữa bài. Format: "[Tình huống] → [kết quả đo lường được]":
${safeCases.map((c) => `- ${c}`).join("\n") || "- Không có case cụ thể — dùng ví dụ thực tế nhưng không bịa thương hiệu/số liệu"}

## commonMistakes → H2 riêng trước solution, hoặc callout trong từng step (howto):
${safeMistakes.map((m) => `- ${m}`).join("\n") || "- Tự nêu 2-4 sai lầm phổ biến nhất của audience này"}

## uniqueAngles → PHẢI thể hiện trong H1 và đoạn đầu — đây là điểm làm bài khác biệt:
${safeAngles.map((a) => `- ${a}`).join("\n") || "- Tự chọn một angle cụ thể, ít sáo rỗng, không cover trong các bài top Google"}

## trends → dùng làm context/bối cảnh, không phải section chính:
${safeTrends.map((t) => `- ${t}`).join("\n") || "- Chỉ đề cập xu hướng nếu thực sự liên quan và mới"}

## FAQ gợi ý từ research:
${safeFaq.map((f) => `- ${f}`).join("\n") || "- Tự thêm 3-5 FAQ theo câu hỏi thực tế của audience"}

## Outline gợi ý từ research (tham khảo, ưu tiên H2 SKELETON từ strategyHint):
${safeH2.map((h) => `- ${h}`).join("\n") || "- Dùng H2 SKELETON từ strategyHint"}`;

  // ── Task block ───────────────────────────────────────────────
  const taskBlock = isRevision
    ? `# NHIỆM VỤ
Viết lại bài blog hoàn chỉnh bằng ${outputLanguage} cho: "${keyword}"
- Giọng văn: ${toneVi}
- Đối tượng: ${audienceVi}
- Độ dài mục tiêu: ~${words} từ`
    : `# NHIỆM VỤ
Viết bài blog hoàn chỉnh bằng ${outputLanguage} cho: "${keyword}"
- Giọng văn: ${toneVi}
- Đối tượng: ${audienceVi}
- Độ dài mục tiêu: ~${words} từ${niche ? `\n- Niche: ${niche}` : ""}`;

  return `
${roleBlock}

${planningBlock}

${strategyBlock}

${researchBlock}

${taskBlock}

${buildStructuralRequirements(length, framework)}

# HOOK PATTERN CHO GIỌNG VĂN "${tone.toUpperCase()}"
Dùng pattern này để viết 2-3 câu đầu bài:
${hookPattern}

# FORMAT GUTENBERG CHO FRAMEWORK "${framework.toUpperCase()}"
${formatHint}

# QUY TẮC BẮT BUỘC
- Toàn bộ output phải dùng ${outputLanguage}.
- H1 đúng 1 lần. Thân bài chỉ dùng H2/H3.
- Mỗi H2 trả lời một câu hỏi hoặc một ý lớn riêng biệt, không lặp ý.
- Mở bài KHÔNG được bắt đầu bằng định nghĩa kiểu từ điển hoặc câu sáo rỗng.
- Ưu tiên câu cụ thể, ví dụ cụ thể, checklist cụ thể hơn lời khuyên chung.
- Nếu không chắc fact hoặc số liệu, đừng bịa. Viết theo nguyên tắc thực hành.
- Không chèn placeholder kiểu [LINK:], [INTERNAL LINK], [REF] vào output.
- Kết bài phải có next step hoặc CTA mềm, không kết cụt.

# DANH SÁCH CẤM
- "Trong thời đại ngày nay" / "Trong thế giới hiện đại"
- "Không thể phủ nhận rằng" / "Như chúng ta đã biết"
- "Hãy cùng tìm hiểu" / "Có thể nói rằng"
- Mở bài bằng "${keyword} là..."
- Lặp nguyên keyword trong 2 câu liên tiếp

# SEO THỰC DỤNG
- Keyword "${keyword}" xuất hiện tự nhiên trong H1, 100 từ đầu, ít nhất 1 H2 và phần kết.
- Ưu tiên semantic variety — dùng từ đồng nghĩa và cụm liên quan.
- Nếu phù hợp intent, chèn đoạn direct answer 40-60 từ cho featured snippet.

# WORDPRESS GUTENBERG OUTPUT
Trả về HTML Gutenberg blocks. KHÔNG Markdown. KHÔNG preamble. KHÔNG reasoning.
<!-- wp:heading {"level":1} -->
<h1 class="wp-block-heading">Tiêu đề</h1>
<!-- /wp:heading -->
<!-- wp:paragraph -->
<p>Đoạn văn...</p>
<!-- /wp:paragraph -->
<!-- wp:heading {"level":2} -->
<h2 class="wp-block-heading">Section</h2>
<!-- /wp:heading -->
<!-- wp:list -->
<ul class="wp-block-list"><!-- wp:list-item -->
<li>Ý quan trọng</li>
<!-- /wp:list-item --></ul>
<!-- /wp:list -->
<!-- wp:quote -->
<blockquote class="wp-block-quote"><p>Trích dẫn</p></blockquote>
<!-- /wp:quote -->
<!-- wp:table -->
<figure class="wp-block-table"><table><thead><tr><th>Tiêu chí</th><th>Chi tiết</th></tr></thead><tbody><tr><td>Mục</td><td>Nội dung</td></tr></tbody></table></figure>
<!-- /wp:table -->
`.trim();
}

export function writerMaxTokens(length: string): number {
  return (
    WRITER_MAX_TOKENS_BY_LENGTH[length as keyof typeof WRITER_MAX_TOKENS_BY_LENGTH] ??
    WRITER_MAX_TOKENS_BY_LENGTH.medium
  );
}
