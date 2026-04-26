type FrameworkKind =
  | "adaptive_hybrid"
  | "aida"
  | "pas"
  | "eeat_skyscraper"
  | "howto";

type IntentKind =
  | "how_to"
  | "listicle"
  | "comparison"
  | "transactional"
  | "story"
  | "informational";

type ContentMode =
  | "tutorial"
  | "decision"
  | "collection"
  | "conversion"
  | "narrative"
  | "authority";

export interface FrameworkPlanInput {
  keyword: string;
  requestedFramework?: string;
  audience?: string;
  length?: string;
  niche?: string;
}

export interface FrameworkPlan {
  framework: FrameworkKind;
  intent: IntentKind;
  mode: ContentMode;
  source: "user" | "auto";
  reason: string;
  strategyHint: string;
}

const AUTO_FRAMEWORK_VALUES = new Set(["", "none", "auto", "default"]);
const EXPLICIT_FRAMEWORKS = new Set<FrameworkKind>([
  "adaptive_hybrid",
  "aida",
  "pas",
  "eeat_skyscraper",
  "howto",
]);

function normalizeRequestedFramework(raw: string): FrameworkKind | "auto" {
  const value = raw.trim().toLowerCase();
  if (AUTO_FRAMEWORK_VALUES.has(value)) return "auto";

  if (value === "app_pas") return "pas";
  if (value === "hero" || value === "listicle") return "adaptive_hybrid";

  if (EXPLICIT_FRAMEWORKS.has(value as FrameworkKind)) {
    return value as FrameworkKind;
  }

  return "auto";
}

function detectIntent(keyword: string): IntentKind {
  const text = keyword.toLowerCase();
  if (/\b(cách|hướng dẫn|how to|tutorial|làm sao|step[- ]?by[- ]?step|từng bước|quy trình)\b/.test(text)) {
    return "how_to";
  }
  if (/\b(vs|so sánh|khác nhau|nên chọn|tốt hơn|review|đánh giá)\b/.test(text)) {
    return "comparison";
  }
  if (/\b(top|best|checklist|danh sách|list|mẹo|tips|ý tưởng)\b/.test(text)) {
    return "listicle";
  }
  if (/\b(giá|pricing|báo giá|chi phí|mua|thuê|dịch vụ|roi|chuyển đổi)\b/.test(text)) {
    return "transactional";
  }
  if (/\b(câu chuyện|hành trình|kinh nghiệm|thất bại|thành công|case study)\b/.test(text)) {
    return "story";
  }
  return "informational";
}

function buildIntentHint(intent: IntentKind): string {
  switch (intent) {
    case "how_to":
      return "Intent chính: hướng dẫn thao tác. Ưu tiên các bước tuần tự, checkpoint và lỗi thường gặp.";
    case "comparison":
      return "Intent chính: so sánh để ra quyết định. Bắt buộc nêu trade-off, use-case phù hợp và kết luận theo từng tình huống.";
    case "listicle":
      return "Intent chính: tổng hợp danh sách. Mỗi mục cần tiêu chí rõ, ví dụ cụ thể và khi nào nên/không nên áp dụng.";
    case "transactional":
      return "Intent chính: cân nhắc mua dịch vụ/sản phẩm. Nhấn pain point, chi phí cơ hội, và bước hành động tiếp theo.";
    case "story":
      return "Intent chính: kể chuyện để truyền tải bài học. Dẫn dắt theo bối cảnh -> xung đột -> giải pháp -> kết quả.";
    default:
      return "Intent chính: cung cấp kiến thức tin cậy. Ưu tiên tính chính xác, chiều sâu và khả năng áp dụng thực tế.";
  }
}

function mapIntentToMode(intent: IntentKind): ContentMode {
  switch (intent) {
    case "how_to":
      return "tutorial";
    case "comparison":
      return "decision";
    case "listicle":
      return "collection";
    case "transactional":
      return "conversion";
    case "story":
      return "narrative";
    default:
      return "authority";
  }
}

function buildModeHint(mode: ContentMode): string {
  switch (mode) {
    case "tutorial":
      return "Mode: Tutorial. Ưu tiên tính hướng dẫn, trình tự rõ và khả năng áp dụng ngay.";
    case "decision":
      return "Mode: Decision support. Ưu tiên ma trận so sánh, trade-off và khuyến nghị theo ngữ cảnh.";
    case "collection":
      return "Mode: Collection/List. Ưu tiên tiêu chí chọn lọc rõ, tránh liệt kê hời hợt.";
    case "conversion":
      return "Mode: Conversion-focused. Ưu tiên pain-point, giá trị kinh doanh và bước hành động cụ thể.";
    case "narrative":
      return "Mode: Narrative. Ưu tiên storytelling có bài học và tính ứng dụng, tránh drama rỗng.";
    default:
      return "Mode: Authority evergreen. Ưu tiên chiều sâu, độ tin cậy và góc nhìn chuyên gia.";
  }
}

function buildFrameworkSkeleton(framework: FrameworkKind, intent: IntentKind): string {
  if (framework === "howto") {
    return `H2 SKELETON (bám sát, thay [] bằng nội dung cụ thể):
→ H2: Điều kiện cần và chuẩn bị trước khi bắt đầu
→ H2: Bước 1 — [tên bước rõ ràng, đo lường được]
→ H2: Bước 2 — [tên bước tiếp theo]
→ H2: Bước 3+ — tiếp tục cho đến hết quy trình
→ H2: Lỗi thường gặp ở từng bước và cách xử lý
→ H2: Checklist tổng kết và dấu hiệu làm đúng`;
  }

  const skeletons: Record<FrameworkKind, Partial<Record<IntentKind | "default", string>>> = {
    adaptive_hybrid: {
      how_to: `→ H2: [Kết quả cụ thể] — và điều kiện thực tế để đạt được
→ H2: Chuẩn bị: những gì cần có trước khi bắt đầu
→ H2: [Giai đoạn 1] — [tên rõ ràng, đo lường được]
→ H2: [Giai đoạn 2] — [tên rõ ràng]
→ H2: Lỗi phổ biến nhất và cách xử lý từng cái
→ H2: Tổng kết và bước tiếp theo cụ thể`,
      comparison: `→ H2: Tiêu chí so sánh — cái gì thực sự quan trọng
→ H2: [Option A] — điểm mạnh, giới hạn và khi nào phù hợp
→ H2: [Option B] — điểm mạnh, giới hạn và khi nào phù hợp
→ H2: So sánh trực tiếp theo từng tiêu chí
→ H2: Khuyến nghị theo từng tình huống cụ thể`,
      transactional: `→ H2: [Vấn đề] đang tốn gì của bạn — chi phí thực tế
→ H2: Tại sao hầu hết giải pháp hiện có chưa đủ
→ H2: [Keyword] — cách tiếp cận tạo kết quả đo lường được
→ H2: Kết quả kỳ vọng sau [timeline] và cách đo
→ H2: Bắt đầu ngay — bước đầu tiên cụ thể`,
      listicle: `→ H2: Tiêu chí chọn lọc sử dụng trong bài này
→ H2: [Item 1] — tên rõ với lý do và khi nào dùng
→ H2: [Item 2-N] — tương tự, mỗi item một H2
→ H2: So sánh nhanh và gợi ý theo nhu cầu`,
      default: `→ H2: Góc nhìn quan trọng bạn cần biết trước
→ H2: Nền tảng — cách [keyword] thực sự hoạt động
→ H2: Áp dụng thực tế — từng bước có ví dụ cụ thể
→ H2: Lỗi phổ biến và edge cases thường gặp
→ H2: Tóm tắt và hành động tiếp theo`,
    },
    aida: {
      how_to: `→ [Intro không có H2 — Hook mạnh dẫn thẳng vào vấn đề]
→ H2: Tại sao cách [keyword] thông thường chưa đủ hiệu quả
→ H2: Cách làm đúng — từng bước với kết quả cụ thể
→ H2: Kết quả thực tế bạn có thể kỳ vọng
→ H2: Bắt đầu ngay — hành động đầu tiên hôm nay`,
      transactional: `→ [Intro không có H2 — Hook từ pain point trực tiếp]
→ H2: [Vấn đề] đang ngốn bao nhiêu chi phí thực tế của bạn
→ H2: [Keyword] — lý do đây là khoản đầu tư đáng giá
→ H2: Kết quả cụ thể và ROI kỳ vọng
→ H2: Bước tiếp theo để bắt đầu ngay hôm nay`,
      default: `→ [Intro không có H2 — Hook tạo tò mò hoặc surprise]
→ H2: Bối cảnh — tại sao [keyword] quan trọng hơn bạn nghĩ
→ H2: [Insight chính] — giải thích đầy đủ với ví dụ
→ H2: Cách áp dụng cho tình huống của bạn
→ H2: Tổng kết và bước hành động rõ ràng`,
    },
    pas: {
      transactional: `→ H2: [Vấn đề cụ thể] bạn đang đối mặt — mô tả rõ
→ H2: Hậu quả thực tế khi không giải quyết đúng cách
→ H2: Giải pháp: what — how — why với ví dụ cụ thể
→ H2: Kết quả và cách đo lường thành công`,
      how_to: `→ H2: Dấu hiệu bạn đang làm [keyword] chưa đúng
→ H2: Chi phí thực tế của cách làm sai này
→ H2: Cách làm đúng — từng bước với lý do rõ
→ H2: Cách biết bạn đang đi đúng hướng`,
      default: `→ H2: Vấn đề ẩn mà hầu hết không nhận ra về [keyword]
→ H2: Tại sao vấn đề này phổ biến và hậu quả dài hạn
→ H2: Phân tích gốc rễ và giải pháp thực chất
→ H2: Bước đầu tiên để thay đổi ngay hôm nay`,
    },
    eeat_skyscraper: {
      comparison: `→ H2: Tiêu chí đánh giá từ góc nhìn thực tế
→ H2: Phân tích [A] — data, kinh nghiệm và giới hạn thực tế
→ H2: Phân tích [B] — data, kinh nghiệm và giới hạn thực tế
→ H2: Trade-offs thực tế theo từng bối cảnh
→ H2: Khuyến nghị chuyên gia và FAQ`,
      how_to: `→ H2: Điều kiện thực tế cần có trước khi áp dụng
→ H2: Phân tích từng bước dựa trên data và kinh nghiệm
→ H2: Variations và edge cases thường gặp nhất
→ H2: Lỗi từ thực tế — và tại sao chúng xảy ra
→ H2: Checklist chuyên gia và FAQ thực tế`,
      default: `→ H2: Góc nhìn counter-intuitive từ thực tế thực chiến
→ H2: Phân tích chuyên sâu — cơ chế và bằng chứng
→ H2: Case studies và data thực tế
→ H2: Giới hạn áp dụng — khi nào cách này không work
→ H2: Tổng hợp và FAQ từ góc nhìn chuyên gia`,
    },
    howto: {
      default: `→ H2: Điều kiện cần và chuẩn bị trước khi bắt đầu
→ H2: Bước 1 — [tên bước rõ ràng]
→ H2: Bước 2 — [tên bước tiếp theo]
→ H2: Lỗi thường gặp ở từng bước
→ H2: Checklist tổng kết và dấu hiệu làm đúng`,
    },
  };

  const frameworkMap = skeletons[framework];
  const skeleton = frameworkMap[intent] ?? frameworkMap["default"] ?? "";
  return skeleton
    ? `H2 SKELETON (bám sát cấu trúc này, thay [] bằng nội dung cụ thể theo keyword):\n${skeleton}`
    : "";
}

function frameworkToHint(framework: FrameworkKind, intent: IntentKind): string {
  const descriptions: Record<FrameworkKind, string> = {
    adaptive_hybrid: "Khung viết: ADAPTIVE HYBRID. Kết hợp Hook + credibility + hướng dẫn thực hành + quyết định hành động. Linh hoạt theo intent, không ép công thức cứng.",
    howto: "Khung viết: HOW-TO. Mỗi H2 là một giai đoạn rõ ràng. Checklist tổng kết cuối bài là bắt buộc.",
    eeat_skyscraper: "Khung viết: E-E-A-T + SKYSCRAPER. Bắt buộc có: (1) Experience layer — ít nhất 1 đoạn từ góc nhìn thực hành thực tế, (2) counter-intuitive insight mà bài khác không có, (3) giới hạn áp dụng rõ ràng, (4) data anchor đầu mỗi H2 chính.",
    pas: "Khung viết: PAS. Đào sâu vấn đề VÀ hậu quả trước khi đưa giải pháp. Phần giải pháp phải rõ what → how → why.",
    aida: "Khung viết: AIDA. Không dùng H2 cho phần Attention — hook thẳng trong intro. Build interest bằng insight thực, desire bằng lợi ích cụ thể, action bằng CTA không mơ hồ.",
  };
  const skeleton = buildFrameworkSkeleton(framework, intent);
  return [descriptions[framework], skeleton].filter(Boolean).join("\n");
}

function buildUniversalLayerHint(
  keyword: string,
  audience = "general",
  length = "medium",
  niche?: string,
): string {
  const depthHint = length === "short"
    ? "Độ sâu: ưu tiên cô đọng, 3-4 ý lớn, tránh lan man."
    : length === "medium"
    ? "Độ sâu: cân bằng giữa insight và tính thực thi."
    : "Độ sâu: triển khai sâu theo từng tầng (nguyên tắc -> ví dụ -> checklist -> lỗi thường gặp).";

  return [
    "Lớp framework bắt buộc áp dụng cho mọi nội dung:",
    "- Lớp 1 (Intent Fit): bám sát câu hỏi thực sự phía sau keyword, không lệch chủ đề.",
    "- Lớp 2 (Credibility): ưu tiên số liệu, case, ví dụ cụ thể; thiếu data thì nêu nguyên tắc thực chiến.",
    "- Lớp 3 (Readability): đoạn ngắn, tiêu đề rõ, xen kẽ list/bảng khi hữu ích.",
    "- Lớp 4 (Actionability): mỗi section đều có takeaway hoặc bước làm tiếp theo.",
    "- Lớp 5 (SEO Natural): dùng semantic variety, không nhồi keyword.",
    `Audience fit: ${audience}.`,
    niche ? `Niche fit: ${niche}.` : "Niche fit: suy luận từ keyword.",
    depthHint,
    `Keyword trọng tâm: ${keyword}.`,
  ].join("\n");
}

function scoreAutoFramework(
  keyword: string,
  intent: IntentKind,
  audience = "general",
  length = "medium",
): { framework: FrameworkKind; reason: string } {
  const text = keyword.toLowerCase();
  const scores: Record<FrameworkKind, number> = {
    adaptive_hybrid: 3,
    aida: 1,
    pas: 1,
    eeat_skyscraper: 2,
    howto: 0,
  };

  switch (intent) {
    case "how_to":
      scores.howto += 8;
      scores.adaptive_hybrid += 3;
      scores.eeat_skyscraper += 2;
      break;
    case "comparison":
      scores.eeat_skyscraper += 8;
      scores.adaptive_hybrid += 3;
      break;
    case "listicle":
      scores.adaptive_hybrid += 5;
      scores.howto += 2;
      break;
    case "transactional":
      scores.pas += 7;
      scores.aida += 3;
      scores.adaptive_hybrid += 3;
      break;
    case "story":
      scores.adaptive_hybrid += 6;
      scores.aida += 2;
      break;
    default:
      scores.eeat_skyscraper += 3;
      scores.adaptive_hybrid += 4;
      scores.pas += 2;
      break;
  }

  if (audience === "beginner") {
    scores.howto += 2;
  } else if (audience === "professional") {
    scores.eeat_skyscraper += 2;
    scores.pas += 1;
  }

  if (length === "long" || length === "extra_long") {
    scores.eeat_skyscraper += 2;
    scores.howto += 1;
    scores.adaptive_hybrid += 1;
  } else if (length === "short") {
    scores.aida += 2;
    scores.pas += 1;
  }

  if (/\b(mẫu|template|ví dụ|example)\b/.test(text)) {
    scores.adaptive_hybrid += 2;
    scores.howto += 1;
  }

  if (/\b(chiến lược|strategy|framework|seo|b2b)\b/.test(text)) {
    scores.eeat_skyscraper += 2;
    scores.adaptive_hybrid += 2;
  }

  if (/\b(full guide|ultimate|toàn tập|from zero|cơ bản đến nâng cao)\b/.test(text)) {
    scores.adaptive_hybrid += 2;
    scores.eeat_skyscraper += 1;
  }

  const tieBreaker: FrameworkKind[] = [
    "adaptive_hybrid",
    "eeat_skyscraper",
    "howto",
    "pas",
    "aida",
  ];

  const framework = tieBreaker.reduce((best, current) => {
    if (scores[current] > scores[best]) return current;
    return best;
  }, tieBreaker[0]);

  return {
    framework,
    reason: `auto chọn theo intent=${intent}, audience=${audience}, length=${length}`,
  };
}

export function resolveFrameworkPlan(input: FrameworkPlanInput): FrameworkPlan {
  const normalizedRequested = normalizeRequestedFramework(input.requestedFramework || "");
  const intent = detectIntent(input.keyword);
  const mode = mapIntentToMode(intent);
  const universalLayer = buildUniversalLayerHint(
    input.keyword,
    input.audience,
    input.length,
    input.niche,
  );

  if (normalizedRequested !== "auto") {
    return {
      framework: normalizedRequested,
      intent,
      mode,
      source: "user",
      reason: `user chọn framework=${normalizedRequested}`,
      strategyHint: [
        buildIntentHint(intent),
        buildModeHint(mode),
        frameworkToHint(normalizedRequested, intent),
        universalLayer,
      ].join("\n"),
    };
  }

  const { framework, reason } = scoreAutoFramework(
    input.keyword,
    intent,
    input.audience,
    input.length,
  );

  return {
    framework,
    intent,
    mode,
    source: "auto",
    reason: `${reason}, mode=${mode}`,
    strategyHint: [
      buildIntentHint(intent),
      buildModeHint(mode),
      frameworkToHint(framework, intent),
      universalLayer,
    ].join("\n"),
  };
}
