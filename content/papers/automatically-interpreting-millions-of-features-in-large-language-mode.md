---
title: Automatically Interpreting Millions of Features in Large Language Models
status: summarized
track: circuits
url: https://arxiv.org/pdf/2410.13928
added: 2026-12-28
read_on: 2026-12-28
---

The main interesting thing here is that they distinguish input and ouput features:

Automatic interpretability methods, including most of those
explored in this paper, typically look for correlations between activation of a feature and some natural-language
property of the input. However, some features are more
closely related to what the model will output. For example,
we find a feature whose activation causes the model to
output words associated with reputation but does not have a
simple interpretation in terms of inputs.
We define an output feature as a feature that causes a property of the model’s output that can be easily explained in natural language. 

The paper say (and this is backed up by [[SAEs Are Good for Steering – If You Select the Right Features]]) that output features are more relevant for steering purposes.

?? the distinction seems to much focused on the subject rather than the object? Can such a distinction survive a more functional perspective?
