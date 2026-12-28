---
title: SAEs Are Good for Steering – If You Select the Right Features
status: summarized
track: circuits
url: https://aclanthology.org/2025.emnlp-main.519.pdf
added: 2026-12-28
read_on: 2026-12-28
---

In this work, they formalize two distinct roles that
features can play: input features, which capture
patterns within the model’s input, and output features, whose main role is to directly influence the
tokens the model generates. To find them, we propose input scores and output scores. (this is an extension of [[Automatically Interpreting Millions of Features in Large Language Models]]) 

They find a way to automatically detect these features (input and output scores) and they show that input features are worse for steering than output features. They further show, that given the scores there is no real overlap between the two classes
