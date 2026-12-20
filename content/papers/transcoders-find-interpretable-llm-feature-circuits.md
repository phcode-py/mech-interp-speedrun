---
title: Transcoders Find Interpretable LLM Feature Circuits
status: summarized
track: lenses
url: https://arxiv.org/pdf/2406.11944
added: 2026-12-20
read_on: 2026-12-20
---

Per-MLP transcoders (PLT) are wide one-hidden MLPs that replace the models normal MLP, trained preserve its input-output behaviour while keeping its hidden state sparse. 

This accomplishes two goals:

- **Neuron-2-Neuron attribution factors (on same Token)**: When using two SAEs at Layer $l$ (pre and post MLP) the input-times-gradient (= first order linear approximation of attribution) contains an input dependent factor in its gradient, that is, the gradient is not constant with respect to the input (There is a non-linear function, the MLP, in between). When replacing the entire MLP instead with a PLT, (interpretable) Neurons have nothing non-linear in between them and the gradient becomes input-indepented
-  **Neuron-2-Neuron attribution factors (on different Tokens)** the roughly same procedure works also trough attention. Importantly the input-indepentend factor accounts only for the OV part of the attention circuit because the QK part is non-linear (attentions softmax)


The goal of this PLT is to facilitate discoviers of paths that might be independent of the input, ie an actual property of the model


?? all attributions are one token at a time: one token attributes for a change in one other. might there be situations in which a token only attributes under the presence of one other token?

?? The Path via attention and the absence of the QK part suggests that the input independent part says "a circuit exists this strongly" and this is then scaled by an input dependent factor saying "how strongly do i want to use this path". How do different strengths look here?
