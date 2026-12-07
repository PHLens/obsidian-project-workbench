---
type: writing
title: Demo Paper
kind: paper
status: draft
tags: [research]
project: "[[Projects/Demo Project]]"
writing_stage: framing
central_claim: "Explicit constraints may improve migration decisions; the benefit remains a hypothesis."
audience: "Systems researchers assessing the mechanism and its evidence"
---
# Demo Paper

## Introduction

This draft investigates why a working implementation may transfer poorly when resource constraints change. A representative failure motivates the question; broader benefit remains to be tested.


## Argument Map

<!-- workbench-writing:argument -->
#### Supporting claims

1. A representative workload exposes a concrete migration constraint.
2. An explicit model may identify the constraint before a rewrite.
3. A controlled comparison must test its independent contribution.

#### Evidence gaps

Separate the effect of the representation from additional search budget. Do not generalize from one workload.
<!-- /workbench-writing:argument -->


## Introduction Practice

<!-- workbench-writing:introduction -->
练习路径：背景 → 缺口 → 问题 → insight → 贡献边界

#### Current exercise

Write a motivation paragraph from one observed failure.

#### State

draft

#### Outline

Observed failure → why it matters → what is unexplained → research question.

#### Prose attempt

A source implementation can encode assumptions that do not hold on a new device. Our motivating example asks which assumptions must be preserved or adapted. We have not established that the same mechanism explains other workloads.

#### Evidence and gaps

Link a reproducible failure record before claiming a general gap.

#### Feedback

Explain the causal transition from observation to research question.

#### Next revision

Replace the broad opening with a specific measured example.
<!-- /workbench-writing:introduction -->


## Method Practice

<!-- workbench-writing:method -->
练习路径：假设 → 设计 → 机制 → 实现 → 适用范围

#### Current exercise

Connect one design decision to a specific failure cause.

#### State

todo

#### Outline

Cause → constraint → design → expected mechanism → boundary.

#### Prose attempt

The model records a resource requirement before selecting a rewrite. This should reject infeasible candidates; it does not establish that the remaining candidate is fast.

#### Evidence and gaps

Need an example where the constraint changes the selected candidate.

#### Feedback



#### Next revision
<!-- /workbench-writing:method -->


## Experiments Practice

<!-- workbench-writing:experiments -->
练习路径：命题 → 设置与对照 → 指标 → 结果 → 解释与局限

#### Current exercise

Specify a comparison that could falsify the claim.

#### State

todo

#### Outline

Compare direct generation, source reuse, and explicit constraints under the same budget.

#### Prose attempt



#### Evidence and gaps

The independent performance benefit is not yet measured. No improvement is a valid possible outcome.

#### Feedback



#### Next revision

Choose a workload and state how each possible outcome changes the claim.
<!-- /workbench-writing:experiments -->


## Materials

<!-- workbench-writing:materials -->


<!-- workbench-writing:material:demo-record -->
#### Source

[[Records/2026-11-22#Research]]

#### Section

introduction

#### Purpose

Motivates the workload question; this record is not a performance result.
<!-- /workbench-writing:material:demo-record -->

<!-- workbench-writing:material:demo-source -->
#### Source

[[Library/Example Paper#^example-evidence]]

#### Section

experiments

#### Purpose

Guides the controlled comparison and its limitations.
<!-- /workbench-writing:material:demo-source -->
<!-- /workbench-writing:materials -->


## Manuscript

<!-- workbench-writing:manuscript -->
正文可保留在原位置；在这里链接已稳定的段落。
<!-- /workbench-writing:manuscript -->
