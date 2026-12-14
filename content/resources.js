// 分类同时用于上传表单和资源页。左边是填入 category 的标识，右边是双语名称。
// 访客只会看到有资源的分类。保留 other 供未分类的文件使用。
const resourceCategories = {
  cv: { en: "CV", zh: "个人简历", icon: "📄" },
  reading: { en: "Literature review", zh: "文献阅读", icon: "📚" },
  research: { en: "Research tools", zh: "研究工具", icon: "🔬" },
  talks: { en: "Seminars", zh: "学术报告", icon: "🎙️" },
  data: { en: "Datasets", zh: "数据集" },
  code: { en: "Code", zh: "代码", icon: "💻" },
  teaching: { en: "Teaching materials", zh: "教学资料" },
  other: { en: "Other", zh: "其他" }
};

// 标签可跨分类使用，资源中的 tags 数组引用以下标识。
const resourceTags = {
  example: { en: "Example", zh: "示例" },
  template: { en: "Template", zh: "模板" },
  notes: { en: "Notes", zh: "笔记" },
  methods: { en: "Research methods", zh: "研究方法" }
};

// 资源页按此顺序展示。file 是相对于 index.html 的文件路径，filename 为可选的下载文件名。
// keywords 为可选的搜索关键词。bytes 可以省略，表示不显示大小。
const resources = [
  {
    "id": "cv",
    "category": "cv",
    "tags": [
      "example"
    ],
    "keywords": "个人简历 学术简历 CV curriculum vitae resume résumé",
    "title": {
      "en": "Curriculum Vitae (CV)",
      "zh": "个人简历（CV）"
    },
    "description": {
      "en": "A bilingual sample CV with education, appointments, publications and teaching.",
      "zh": "中英文双语示例，包含教育经历、职业经历、学术论文和教学情况。"
    },
    "file": "assets/resources/yichen-lin-cv.pdf",
    "bytes": 143372,
    "createdAt": "2026-12-12T08:29:43.000Z",
    "updatedAt": "2026-12-14T03:39:27.000Z",
    "version": "v1.0"
  },
  {
    "id": "literature-notes",
    "category": "reading",
    "tags": [
      "template",
      "notes",
      "methods"
    ],
    "keywords": "论文 精读 表格 模板 Excel paper notes template",
    "title": {
      "en": "Literature review spreadsheet",
      "zh": "文献阅读记录表"
    },
    "description": {
      "en": "Track research questions, assumptions, findings and page references in 16 bilingual columns.",
      "zh": "用 16 个中英双语字段记录研究问题、关键假设、主要发现和证据所在页码。"
    },
    "file": "assets/resources/literature-notes.csv",
    "bytes": 538,
    "createdAt": "2026-12-12T08:29:43.000Z",
    "updatedAt": "2026-12-14T03:39:27.000Z",
    "version": "v1.0"
  },
  {
    "id": "reproducibility-checklist",
    "category": "research",
    "tags": [
      "methods"
    ],
    "keywords": "复现 数据 核对 Markdown replication research data",
    "title": {
      "en": "Reproducibility checklist",
      "zh": "实证研究复现清单"
    },
    "description": {
      "en": "Check the data, software environment and results before sharing a project.",
      "zh": "分享研究项目前，逐项核对数据来源、运行环境、分析步骤和复现结果。"
    },
    "file": "assets/resources/reproducibility-checklist.md",
    "bytes": 1834,
    "createdAt": "2026-12-12T08:29:43.000Z",
    "updatedAt": "2026-12-14T03:39:27.000Z",
    "version": "v1.0"
  },
  {
    "id": "seminar-notes",
    "category": "talks",
    "tags": [
      "template",
      "notes"
    ],
    "keywords": "讲座 会议 记录 Markdown lecture talk",
    "title": {
      "en": "Seminar notes template",
      "zh": "学术报告笔记模板"
    },
    "description": {
      "en": "Record the speaker’s argument, the evidence behind it and questions to follow up after the talk.",
      "zh": "按报告观点、支撑证据和现场讨论整理笔记，记录会后值得跟进的问题。"
    },
    "file": "assets/resources/seminar-notes.md",
    "bytes": 1616,
    "createdAt": "2026-12-12T08:29:43.000Z",
    "updatedAt": "2026-12-14T06:38:51.000Z",
    "version": "v1.1",
    "versionNote": "新增行内公式与多行推导示例。\nAdded inline math and a multi-line derivation."
  },
  {
    "id": "homepage-studio",
    "kind": "link",
    "category": "code",
    "tags": [
      "example"
    ],
    "title": {
      "en": "Academic Homepage Studio",
      "zh": "学术主页开源模板"
    },
    "description": {
      "en": "Get the source code and instructions for building a bilingual academic website.",
      "zh": "查看这套双语学术主页的源代码和搭建指南。"
    },
    "url": "https://github.com/ZZYcccccc/academic-homepage-studio",
    "keywords": "GitHub 源码 个人主页 教程",
    "createdAt": "2026-12-14T04:02:26.000Z",
    "updatedAt": "2026-12-14T04:02:26.000Z",
    "version": "v1.0"
  }
];
