---
added: 2026-12-18
title: Scaling Monosemanticity (the Golden Gate Bridge paper)
status: summarized
track: features
url: https://transformer-circuits.pub/2024/scaling-monosemanticity/index.html
authors: Templeton et al.
year: 2024
tags: ["SAE","steering"]
read_on: 2026-12-18
---

This paper describes a way to detect features using sparse autoencoders (SAEs). They illustrate this using the famous Golden Gate Bridge feature.

A feature is a single scalar (index) in the SAE hidden state vector. There is a single SAE in the model applied separately to each token. It sits in the residual stream.

Say you want to find out which feature corresponds to the Golden Gate Bridge. What you roughly do is:

1. Find out which feature might be interesting (discard the ones that also fire on a negative example, keep the ones that are seen often with positive examples).
2. Let another LLM predict the score on that feature only based on the input. This step is the "interpretability" step: can "a human" predict which context evokes this feature and which doesn't?
3. Steering: increase or decrease activation on that SAE feature. This is typically done by setting an SAE hidden feature scalar to something large outside its commonly observed range (e.g. 10×).
