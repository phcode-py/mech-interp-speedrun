---
title: "The Shape of Beliefs: Geometry, Dynamics, and Interventions along Representation Manifold..."
status: summarized
track: foundations
url: https://arxiv.org/html/2602.02315
added: 2026-12-18
read_on: 2026-12-18
---

This paper tries to identify non-linear "belief-gemeometry".

The setup: give base model a string of numbers drawn from Normal $N(\mu, \sigma)$. The model in-context learns the correct distribution. 

However it also represents this structure smoothly. Plotting residual stream activations in 3-PCA shows two parabola-like curves (each point of the parabola is one point-cloud of token residual streams for one prompt) which lie in orthogonal subspaces.

Additionally these embeddings predict the distributions parameters: fitting a logistic model. Let $x$ be the residual stream of a relevant token, then
$$p(\mu_j \mid x) = \text{SoftMax}(Wx)_j$$
when denoting the $j$th row
$$\Psi(\mu_j)= W_j$$

on obtains (the paper shows this empirically) an embedding of a compact interval of $[200, 800] \subseteq \mathbb{R}$ into $\mathbb{R}^{d_{model}}$
