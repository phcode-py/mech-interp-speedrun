---
title: Latent Planning emerges with Scale
status: summarized
track: circuits
url: https://proceedings.iclr.cc/paper_files/paper/2026/file/1e88850d283305af8cba1ec8ed2f4cae-Paper-Conference.pdf
added: 2026-12-28
read_on: 2026-12-28
---

In this paper they provide an explanation for the "say a/an" latent. They show that this latent is used for backward planning (ie if the model wants to say "accountant", activating the "say an" feature even before counts as a "planning" step that licenses the actual goal of saying "accountant)

Using per-layer MLP transcoders and attribution techniques like in [[Circuit Tracing: Revealing Computational Graphs in Language Models]] they show that there is something like a Planning-looking graph

They define: a feature is considered
planning-relevant if is active at the last position of the input (is), and it either upweights (in the sense of logit-lense) the planned word (or a prefix thereof), or contains it in 5 out of 10 of its top-activating texts. 

So "say an" is NOT a planning feature because it doesnt upweight "accountant" (= it is a mulit-use token), rather its "planned for", while the "accounting" feature IS a planning feature because it has up-weighs "accountant" ( = it is a specific token)

One might think that the "accounting" feature itself causes the "an" token to be predicted (in the sense that "an accountant" is one multi-token word) This would be not plausible because "say an" would then be a somewhat useless mechanism. Ie. planning features would not be "real" backwards planners if they had a first-order effect on the next token ("an"). They disprove this by only steering the planning features and force-freezing the activations of the other features and show that this is much weaker (so the effect goes through the "intermediate and unrelated mechanism")
