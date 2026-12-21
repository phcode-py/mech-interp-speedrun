---
title: Persona Axis
status: summarized
track: safety
url: https://arxiv.org/pdf/2601.10387
added: 2026-12-20
read_on: 2026-12-21
---

Method: 
The Generated 240 persona prompts (in pairs, does exhibit, does not exhibit) Then,
they collected the post-MLP residual stream activation of all response tokens and subtracted the mean
negatively-elicited response activation from the mean positively-elicited activation to obtain our trait
vectors. Then they standardized these role vectors by subtracting the mean vector across roles and ran PCA on them
(n = 377 to 463, depending on the model) to find the main axes of persona variation when the model
expresses different characteristics. 

They interpret by saying: High PC means high cos-sim with that vector.
