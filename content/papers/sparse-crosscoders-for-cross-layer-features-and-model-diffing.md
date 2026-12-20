---
title: Sparse Crosscoders for Cross-Layer Features and Model Diffing
status: summarized
track: lenses
url: https://transformer-circuits.pub/2024/crosscoders/index.html#cross-layer-features
added: 2026-12-20
read_on: 2026-12-20
---

the opener is that superposition might not only happen at a single point in the model (e.g. the way SAE would assume it) but it might be split across layers. This can be motivated by thinking about layers as running "weakly in paralell" that is, most input to a layer k comes from the residual stream NOT written by layer l, so layer k and layer l are only loseley coupled. Many layers suposedly carry information from previous layers or do similar jobs that would make attribution graphs look gigantic. 

The paper introdcues the mathematical abstraction of crosscoders as a wide and shallow microscope inserted at some positions. A cross coder is defined by its read and write set and is always trained to reproduce the base models write given the same read, subject to a sparsity penalty. Special cases are
1. SAEs: read $x_l$, write $x_l$ in the residual stream
2. Per-Layer Transcoders: read $x_l$, write $\operatorname{MLP}(x_l)$ replacing the models (polysemantic) MLP
3. Cross-Layer Transcoder (this papers contribution): read $x_l$, write $\operatorname{MLP}(x_{l}), \operatorname{MLP}(x_{l+1}), \cdots$. More formally cross-layer, strictly causal, MLP crosscoder


?? Causal Attribution graphs draw nodes when the a layers cross-layer transcoder
