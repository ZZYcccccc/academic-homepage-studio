// 本文件中的姓名、院校、论文、课程与学生均为示例。发布前请替换成自己的资料。
// en 为英文，zh 为中文。简介中的 **文字** 会以深蓝色显示。
const profile = {
  name: { en: "Yichen Lin", zh: "林奕辰" },
  company: { en: "Mingyuan University", zh: "明远大学" },
  position: { en: "Assistant Professor", zh: "助理教授" },
  email: "yichen.lin@example.edu",
  office: { en: "Room 406, Science Building", zh: "理科楼 406 室" },
  avatar: "assets/avatar.svg",
  updated: "2026-12",
  bio: {
    en: [
      "I am an Assistant Professor in the Department of Statistics and Data Science at **Mingyuan University**. My research interests include high-dimensional statistics, statistical machine learning, and causal inference.",
      "I study how to identify reliable predictors when a dataset contains many more variables than observations. In particular, I am interested in how well a model trained on one population performs in another."
    ],
    zh: [
      "我现任**明远大学**统计与数据科学系助理教授，主要研究高维统计、统计机器学习和因果推断。",
      "当数据中的变量数远多于样本量时，哪些变量仍然具有可靠的预测能力？我尤其关注模型在不同人群中的表现，以及如何判断一个人群中发现的规律能否推广到另一个人群。"
    ]
  }
};

// 首页经历按这里的顺序显示。end 留空表示至今，整个数组写为 [] 可隐藏对应栏目。
// 学校所在地 location 和辅修专业 minor 均可省略。只写专业名，页面会按语言添加辅修前缀。
const education = [
  {
    start: "2017", end: "2022",
    institution: { en: "Northlake University", zh: "北湖大学" },
    location: { en: "Hangzhou, China", zh: "杭州，中国" },
    degree: { en: "Ph.D. in Statistics", zh: "统计学博士" }
  },
  {
    start: "2013", end: "2017",
    institution: { en: "Jiangzhou University", zh: "江州大学" },
    location: { en: "Nanjing, China", zh: "南京，中国" },
    degree: { en: "B.S. in Mathematics", zh: "数学学士" },
    minor: { en: "Computer Science", zh: "计算机科学" }
  }
];

const experience = [
  {
    start: "2024", end: "",
    institution: { en: "Mingyuan University", zh: "明远大学" },
    position: { en: "Assistant Professor", zh: "助理教授" }
  },
  {
    start: "2022", end: "2024",
    institution: { en: "Westbridge University", zh: "西桥大学" },
    position: { en: "Postdoctoral Fellow", zh: "博士后研究员" }
  }
];

// 首页底部的图标按下列顺序显示。请将平台首页换成你的个人网址，留空 "" 隐藏该项。
const socialLinks = {
  googleScholar: "https://scholar.google.com/",
  orcid: "https://orcid.org/",
  github: "https://github.com/",
  linkedin: "https://www.linkedin.com/",
  arxiv: "https://arxiv.org/"
};

// 研究页的论文请在 content/publications.js 中修改。

// 按学校分组。课程可添加 syllabus 字段，填入教学大纲链接或本地文件路径。
const teaching = [
  {
    university: { en: "Mingyuan University", zh: "明远大学" },
    courses: [
      {
        term: { en: "Fall 2026", zh: "2026 年秋季" },
        code: "STAT 501",
        title: { en: "Statistical Learning", zh: "统计学习" },
        level: { en: "Graduate", zh: "研究生课程" },
        outline: {
          en: "Linear models, cross-validation, regularization, decision trees, and ensemble methods. The final project compares two prediction models on a dataset chosen by the student.",
          zh: "内容涵盖线性模型、交叉验证、正则化、决策树与集成学习。期末项目要求学生自选数据集，比较两种模型的预测表现。"
        }
      },
      {
        term: { en: "Spring 2026", zh: "2026 年春季" },
        code: "STAT 302",
        title: { en: "Statistical Inference", zh: "统计推断" },
        level: { en: "Undergraduate", zh: "本科生课程" },
        outline: {
          en: "Point estimation, likelihood, confidence intervals, and hypothesis testing. Weekly labs use simulations in R to check the coverage of confidence intervals.",
          zh: "内容涵盖点估计、似然、置信区间与假设检验。每周上机课使用 R 模拟实验，检验置信区间的覆盖率。"
        }
      },
      {
        term: { en: "Fall 2025", zh: "2025 年秋季" },
        code: "STAT 602",
        title: { en: "High-Dimensional Statistics", zh: "高维统计" },
        level: { en: "Doctoral", zh: "博士生课程" },
        outline: {
          en: "Concentration inequalities, sparse regression, variable selection, and low-rank matrix estimation. Each student presents a recent paper and reproduces one numerical experiment.",
          zh: "内容涵盖集中不等式、稀疏回归、变量选择与低秩矩阵估计。每位学生需报告一篇近期论文，并复现其中一项数值实验。"
        }
      }
    ]
  },
  {
    university: { en: "Westbridge University", zh: "西桥大学" },
    courses: [
      {
        term: { en: "Spring 2024", zh: "2024 年春季" },
        code: "STAT 101",
        title: { en: "Introduction to Statistics", zh: "统计学导论" },
        level: { en: "Undergraduate", zh: "本科生课程" },
        outline: {
          en: "Sampling, study design, data visualization, and simple linear regression. Students design a survey and report what their sample can tell them about the wider population.",
          zh: "内容涵盖抽样、研究设计、数据可视化与一元线性回归。学生将设计问卷，并讨论可以根据样本对总体作出哪些推断。"
        }
      }
    ]
  }
];

// 每组可以自由命名，按需要增删学生。
const studentGroups = [
  {
    title: { en: "Ph.D. students", zh: "博士研究生" },
    students: [
      { name: { en: "Ming Zhao", zh: "赵明" }, year: "2025–", topic: { en: "Variable selection", zh: "变量选择" } },
      { name: { en: "Jia Xu", zh: "徐佳" }, year: "2026–", topic: { en: "Uncertainty quantification", zh: "不确定性量化" } }
    ]
  },
  {
    title: { en: "Master’s students", zh: "硕士研究生" },
    students: [
      { name: { en: "Zihao Wu", zh: "吴子豪" }, year: "2025–", topic: { en: "Causal inference", zh: "因果推断" } },
      { name: { en: "Yue Li", zh: "李悦" }, year: "2026–", topic: { en: "Transfer learning", zh: "迁移学习" } }
    ]
  },
  {
    title: { en: "Former students", zh: "已毕业学生" },
    students: [
      { name: { en: "Rui Chen", zh: "陈睿" }, year: "2024–2026", topic: { en: "Missing data methods", zh: "缺失数据分析" } }
    ]
  }
];
