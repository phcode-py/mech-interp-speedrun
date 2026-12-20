---
added: 2026-12-18
title: "Circuit Tracing: Revealing Computational Graphs in Language Models"
status: summarized
track: circuits
url: https://transformer-circuits.pub/2025/attribution-graphs/methods.html
authors: Ameisen et al.
year: 2025
read_on: 2026-12-20
---

NEED TO COME BACK TO THIS. 

roughly: 
the paper uses strictly causal cross-layer transcoders for each layer and builds a graph where the nodes are one of the four:

- The output nodes correspond to candidate output tokens. We only construct output nodes for the tokens required to reach 95% of the probability mass, up to a total of 10. 9
The intermediate nodes correspond to active cross-layer transcoder features at each prompt token position.
The primary input nodes of the graph correspond to the embeddings of the prompt tokens.
Additional input nodes (“error nodes”) correspond to the portion of each MLP output in the underlying model left unexplained by the CLT.
