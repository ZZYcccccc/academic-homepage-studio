// 搜索栏设置：true 开启，false 关闭。
const paperSearch = {
  enabled: true,          // 整个搜索栏
  yearFilter: true,       // 年份选择
  statusFilter: true,     // 发表状态选择
  searchAbstract: true,   // 在摘要中搜索
  highlight: true,        // 高亮匹配的文字
  showResultCount: true   // 筛选时显示篇数
};

// 研究页的示例论文、期刊及卷期均为虚构，正式使用时请替换。
// 可选的 keywords 支持中英文关键词，便于搜索标题中没有出现的词。
// status 填 "published"（已发表论文）或 "working"（工作论文）。各组按 year 从新到旧，同年按填写顺序。
// 可选字段有 url、pdf、arxiv、code、data。填写完整网址或本地相对路径，留空时隐藏。
// 可用 bib 填写正式的 BibTeX 条目。留空时根据英文资料自动生成。
const publications = [
  // 已发表论文
  {
    status: "published",
    year: 2025,
    title: {
      en: "Estimating treatment effects with incomplete covariates",
      zh: "协变量缺失时的处理效应估计"
    },
    authors: { en: ["Yichen Lin", "Rui Chen"], zh: ["林奕辰", "陈睿"] },
    venue: { en: "Northlake Journal of Statistics", zh: "北湖统计学刊" },
    keywords: { en: ["Causal inference", "Missing data"], zh: ["因果推断", "缺失数据"] },
    volume: "18", issue: "2", pages: "145–163",
    abstract: {
      en: "We compare three ways of estimating treatment effects when baseline measurements are missing. Simulations trace the bias in each estimate as the chance of a missing value becomes more closely tied to treatment assignment.",
      zh: "当部分基线测量值缺失时，我们比较三种处理效应估计方法。模拟实验展示了缺失概率与处理分配的关联增强时，各方法估计偏差的变化。"
    }
  },
  {
    status: "published",
    year: 2024,
    title: {
      en: "A comparison of resampling methods for sparse regression",
      zh: "稀疏回归中重抽样方法的比较"
    },
    authors: { en: ["Yichen Lin"], zh: ["林奕辰"] },
    venue: { en: "Westbridge Statistical Review", zh: "西桥统计评论" },
    keywords: { en: ["Bootstrap", "Sparse regression"], zh: ["自助法", "稀疏回归"] },
    volume: "12", issue: "4", pages: "307–326",
    abstract: {
      en: "We examine how often sparse regression selects the same variables in repeated samples. The comparison focuses on datasets where several predictors carry nearly identical information.",
      zh: "我们考察稀疏回归在重复抽样时选中相同变量的频率，重点比较多项预测变量携带近似信息时不同重抽样方法的表现。"
    }
  },

  // 工作论文
  {
    status: "working",
    year: 2026,
    title: {
      en: "Stable variable selection across populations",
      zh: "跨人群的稳定变量选择"
    },
    authors: { en: ["Yichen Lin", "Ming Zhao"], zh: ["林奕辰", "赵明"] },
    venue: { en: "Mingyuan University Working Paper No. 26-01", zh: "明远大学工作论文第 26-01 号" },
    keywords: { en: ["Transfer learning", "Variable selection"], zh: ["迁移学习", "变量选择"] },
    abstract: {
      en: "A predictor that works well in one population may fail in another. We compare variable selection across several populations and study how the number of shared predictors affects prediction error in a new sample.",
      zh: "在一个人群中表现良好的预测变量，在另一个人群中可能失效。我们比较了多个群体中的变量选择结果，研究不同群体共有的预测变量数量如何影响新样本中的预测误差。"
    }
  },
  {
    status: "working",
    year: 2026,
    title: {
      en: "Prediction intervals for small target samples",
      zh: "小样本目标群体的预测区间"
    },
    authors: { en: ["Jia Xu", "Yichen Lin"], zh: ["徐佳", "林奕辰"] },
    venue: { en: "Preprint", zh: "预印本" },
    keywords: { en: ["Transfer learning", "Uncertainty quantification"], zh: ["迁移学习", "不确定性量化"] },
    abstract: {
      en: "We study a setting where only a few labeled observations come from the population of interest. We use data from a related population to fit the model and reserve the target observations for calibrating prediction intervals.",
      zh: "当目标群体中只有少量带标签的观测时，我们利用相关群体的数据拟合模型，将目标群体中的观测保留用于校准预测区间。"
    }
  },
];
