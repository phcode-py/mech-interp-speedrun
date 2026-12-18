---
added: 2026-12-18
title: How to use and interpret activation patching
status: summarized
track: circuits
url: https://arxiv.org/abs/2404.15255
authors: Heimersheim, Nanda
year: 2024
tags: ["patching"]
read_on: 2026-12-18
---

The core idea of activation patching is to have two kinds of prompts:

- **Clean** — this prompt exhibits a desired property
- **Corrupt** — this prompt does not exhibit a desired property

I think the language

- "turn off" = replacing clean activations with corrupt ones
- "turn on" = replacing corrupt activations with clean ones

makes sense. There are two non-symmetric things one can do. *A* here is any component (neuron in an MLP, transformer head, …).

**Noising** = replacing the activations at a component *A* of the clean prompt with the corrupt activations at *A* (turn off), thereby finding out what changes to the activations at *A* are **necessary** to maintain a certain property (i.e. if these activations are replaced, the property does not hold anymore).

**Denoising** = replacing activations at a component *A* of the corrupt prompt with the clean activations at *A* (turn on), thereby finding out what changes to the activations at *A* are **sufficient** to restore a certain property (i.e. if these activations are replaced, the property must hold).

If the property you study depends on two components *A* AND *B*, then noising *A* or *B* finds a result, but denoising either one might still cause the final property to not show (one active component is not visible, one inactive component is visible).

If the property you study depends on two components *A* OR *B*, then denoising *A* or *B* finds a result, but noising either one might still cause the final property to show (one inactive component is not visible, one active component is visible).

Choosing the components to patch is largely alchemy. Start broadly (e.g. residual stream) and then narrow down (e.g. L1N45).
