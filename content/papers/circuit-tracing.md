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

- The output nodes correspond to candidate output tokens
- The intermediate nodes correspond to active cross-layer transcoder features at each prompt token position.
- The primary input nodes of the graph correspond to the embeddings of the prompt tokens.
- Additional input nodes (“error nodes”) correspond to the portion of each MLP output in the underlying model left unexplained by the CLT. (they are calculated per prompt fixed vectors added to the residual stream to add back the loss of the CLT)

An edge is drawn by calculating the direct linear-effect between two nodes(activation$\times$gradient).

An analysis can be made by starting from the top prediction and working your way back. Nodes are usually too fine grained to be useful. Therefore one groups them into supernodes.

?? MUST READ: https://transformer-circuits.pub/2025/attribution-graphs/methods.html#graphs-interventions

?? Does this work together well with Cyborg Language models? What is the actual use of this technique?

?? If "Neural networks are already clean" then do attribution graphs on raw neurons yield comparable results?
