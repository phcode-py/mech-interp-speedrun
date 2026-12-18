---
added: 2026-12-18
title: Towards Automated Circuit Discovery (ACDC)
status: summarized
track: circuits
url: https://arxiv.org/abs/2304.14997
authors: Conmy et al.
year: 2023
read_on: 2026-12-18
---

Circuit discovery is split into three steps:

1. Observe a behavior that a neural network displays, create a dataset that reproduces the behavior in question, and choose a metric to measure the extent to which the model performs the task.
2. Define the scope of the interpretation, i.e. decide at what level of granularity (e.g. attention heads and MLP layers, individual neurons, whether these are split by token position) one wants to analyze the network. This results in a computational graph of interconnected model units.
3. Perform an extensive and iterative series of patching experiments with the goal of removing as many unnecessary components and connections from the model as possible.

?? Why not end with step 1 and start with something less structured? Can patterns be found without human bias first?
