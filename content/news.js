// 新闻按日期倒序显示。每条 id 都需唯一，用于文章地址 #news/id。
// type 填 blog（博客）或 research（研究动态）。正文段落之间留空行，可选填 url 作为文末链接。
// 以下为模板示例。只填写一种语言时，两种界面都会显示这份内容。
const newsItems = [
  {
    id: "reading-a-paper",
    date: "2026-12-03",
    type: "blog",
    title: {
      en: "Three questions I ask when reading a paper",
      zh: "读一篇论文时，我会先问三个问题"
    },
    body: {
      en: `Before opening the appendix, I try to explain the research question in one sentence. If I need a whole paragraph, I usually have two questions tangled together.

Who is being compared? I write down the unit of observation, the sample and the comparison group. In a school study, for example, an intervention might be assigned to schools while outcomes are measured for individual students.

Which assumption matters most? I pick the one claim that would change my interpretation if it failed. Then I look for a figure or a robustness check that speaks to that assumption.

What would I try next? I finish the note with one concrete idea, such as repeating the analysis on an earlier cohort. The literature notes template on the Resources page has space for each of these questions.`,
      zh: `翻开附录之前，我会先试着用一句话概括论文的研究问题。如果写了一整段还说不清，往往是因为我把两个问题混在了一起。

第一，作者在比较谁？我会写下观测单位、样本范围和对照组。例如，学校推行一项新课程，分配课程的单位可能是学校，衡量效果的单位却是学生。

第二，哪个假设最关键？我会挑出一个一旦不成立就会改变结论的假设，再去找作者用了哪张图、哪项检验来回应这个问题。

第三，下一步可以尝试什么？我会留下一条具体的想法，比如把分析换到更早一届的学生中再做一次。资源页的文献阅读记录表可以用来整理这些笔记。`
    },
    url: "#resources"
  },
  {
    id: "prediction-intervals",
    date: "2026-11-16",
    type: "research",
    title: {
      en: "New preprint on prediction intervals for small samples",
      zh: "新预印本上线，探讨小样本中的预测区间"
    },
    body: {
      en: `How can we assess prediction uncertainty when only a handful of observations come from the group we care about? In a new preprint with Jia Xu, we investigate how to make the most of these observations.

We use a related population to train the model and hold the smaller sample back for calibration. The abstract and citation are available under Working Papers on the Research page.`,
      zh: `如果目标群体只有少量带标签的样本，怎样评估预测中的不确定性？我和徐佳在新预印本中讨论了这些样本应该用在哪一步。

我们用相关群体的数据训练模型，把目标群体中有限的样本留给区间校准。论文摘要和引用信息已放在研究页的「工作论文」部分。`
    },
    url: "#research"
  },
  {
    id: "replication-notes",
    date: "2026-09-24",
    type: "blog",
    title: {
      en: "A fresh folder is my first reproducibility check",
      zh: "复现自己的研究，从一个空文件夹开始"
    },
    body: {
      en: `When I think an analysis is finished, I copy the files I plan to share into a new folder. I open a fresh session and follow the instructions as if I had never seen the project.

This caught a small mistake in a recent exercise. The plotting script used an intermediate table that existed only in my workspace. The first run failed, and the missing step was easy to find.

I now record the command that creates each table and the file it should produce. A short checklist for this exercise is available on the Resources page.`,
      zh: `当我觉得分析已经完成时，会把准备分享的文件复制到一个新文件夹，然后重启分析环境，照着自己写的说明从头运行。

有一次，画图脚本用到了一张只存在于旧工作区里的中间表。换到空文件夹后，程序第一遍就报错了，我很快找到了说明里漏掉的步骤。

现在我会记下每张表格的生成命令和预期输出文件名。资源页里放了一份可以直接使用的复现清单。`
    },
    url: "#resources"
  },
  {
    id: "variable-selection",
    date: "2026-06-08",
    type: "research",
    title: {
      en: "Working paper on variable selection across populations",
      zh: "工作论文更新，研究跨人群的稳定变量选择"
    },
    body: {
      en: `Ming Zhao and I have updated our working paper on how to identify predictors that remain useful across populations.

The new draft follows the same predictors across several samples. It contrasts variables selected in nearly every sample with those selected in just one. The Research page includes the updated abstract.`,
      zh: `我和赵明更新了关于跨人群变量选择的工作论文，讨论如何找出在不同人群中都有预测能力的变量。

新稿跟踪同一组变量在多个样本中的表现，将几乎每次都被选中的变量与仅在一个样本里被选中的变量进行比较。更新后的摘要可以在研究页查看。`
    },
    url: "#research"
  }
];
