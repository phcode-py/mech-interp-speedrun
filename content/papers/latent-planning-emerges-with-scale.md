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
