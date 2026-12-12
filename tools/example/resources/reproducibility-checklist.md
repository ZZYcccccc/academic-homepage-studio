# 实证研究复现清单 / Empirical research reproducibility checklist

## 复现目标 / Target

- [ ] 记下论文版本、目标图表编号和待核对的数值。  
  Record the paper version, figure or table number, and values to verify.
- [ ] 确认单位、样本范围、估计方法和允许的数值误差。  
  Specify the units, sample, estimator, and acceptable numerical tolerance.

## 数据与环境 / Data and environment

- [ ] 记录数据来源、版本、获取日期和访问条件。  
  Log the data source, version, retrieval date, and access conditions.
- [ ] 保留原始数据，只在副本上运行清洗脚本。  
  Keep the raw data intact and run cleaning scripts on a copy.
- [ ] 记录代码版本、软件和依赖包版本、随机种子及脚本执行顺序。  
  Record the code revision, software and package versions, random seeds, and script order.

## 运行与核对 / Run and verify

- [ ] 从空白输出目录开始，按说明运行全部脚本，保存日志。  
  Start with an empty output folder, follow the documented steps, and save the logs.
- [ ] 逐步核对合并、筛选和缺失值处理后的样本量。  
  Compare observation counts after each merge, filter, and missing data step.
- [ ] 对照原文检查估计值、标准误和图表。记录差异及可能原因。  
  Compare estimates, standard errors, and figures with the paper. Note discrepancies and likely causes.

## 核对记录 / Results log

| 图表与指标 / Target | 原文值 / Reported | 复现值 / Reproduced | 差值 / Difference | 备注 / Notes |
| --- | --- | --- | --- | --- |
| | | | | |

- [ ] 写明复现结论、尚未解决的问题，以及他人重新运行所需的步骤。  
  Summarize the outcome, unresolved issues, and steps for another researcher to repeat the run.
