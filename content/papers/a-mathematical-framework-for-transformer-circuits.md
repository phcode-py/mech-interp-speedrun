---
added: 2026-12-18
title: A Mathematical Framework for Transformer Circuits
status: skimmed
track: foundations
url: https://transformer-circuits.pub/2021/framework/index.html
authors: Elhage, Nanda, Olsson et al.
year: 2021
tags: ["attention","residual stream"]
---

This paper introduces the residual stream as the communication channel.

The residual stream is a conceptualization of one $T \times d_{\text{model}}$ matrix per layer, where $T$ is the context size. One interprets the row-space as the "residual space" that is semantically meaningful, and every column (token-in-context — it is unwise to think of this as a single word: positional and contextual information is included in that embedding, *dog* is substantially different in "dog bites man" versus "man bites dog") as living in that space.

One may also choose to interpret the stream per-position (i.e. one $d_{\text{model}}$ vector per layer).

The paper suggests that for a single position $i$ the residual stream connects different layers with "virtual weights" (i.e. a linear transform from feeding layer $x$ to layer $y$), and for a single layer $x$ an attention head connects the two residual streams of two different positions.

Since heads are concatenated at every attention layer, each head reads and writes only to a small subspace of the residual space ($d_{\text{head}} \ll d_{\text{model}}$).

It is important that reading and writing happens **linearly** to the residual stream.

## Questions

?? If heads read/write linear subspaces, do they stay stable across layers somehow?
?? Why are multiple independent attention heads better than a single large one?
?? Is it true that most mech interp lenses or probes are not meaningful in early layers, because they assume each token's embedding has understood enough about its role in context that its residual embedding is free of positional and encyclopedic artifacts? => Yes!
?? Why does this explanation only apply to attention-only nets?

## Important concepts

- Residual stream (see above)
- Circuits
