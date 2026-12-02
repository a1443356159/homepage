---
title: "高维前缀和"
description: "求这样一个算式 首先我们来看二维度前缀和，可以写成这样： 在两个维度分别做，实现了二维的前缀和。 类似的，二进制下的高维前缀和可以写成 例题： P5495 【模板】Dirichlet 前缀和 - 洛谷…"
date: "2025-04-20"
category: "算法竞赛"
tags: ["笔记"]
sourceUrl: "https://a1443356159.github.io/2025/04/20/%E9%AB%98%E7%BB%B4%E5%89%8D%E7%BC%80%E5%92%8C/"
archiveHeadings: []
searchText: "求这样一个算式 首先我们来看二维度前缀和，可以写成这样： 在两个维度分别做，实现了二维的前缀和。 类似的，二进制下的高维前缀和可以写成 例题： P5495 【模板】Dirichlet 前缀和 - 洛谷 质因数分解后变成了高维前缀和问题，每个质因子是一个维度。"
---

<div class="acm-archive" lang="zh-CN">                <p>求这样一个算式</p> <p class="katex-block"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>g</mi><mo stretchy="false">[</mo><mi>S</mi><mo stretchy="false">]</mo><mo>=</mo><munder><mo>∑</mo><mrow><mi>T</mi><mo>⊆</mo><mi>S</mi></mrow></munder><mi>f</mi><mo stretchy="false">[</mo><mi>T</mi><mo stretchy="false">]</mo></mrow><annotation encoding="application/x-tex">g[S] = \sum_{T \subseteq S} f[T] </annotation></semantics></math></p> <p>首先我们来看二维度前缀和，可以写成这样：</p> <pre><code>for(int i=1;i&lt;=n;++i)&#10;    for(int j=1;j&lt;=n;++j)&#10;        	sum[i][j]+=sum[i][j-1];//每一行先分别求个前缀和&#10;for(int j=1;j&lt;=n;++j)&#10;    for(int i=1;i&lt;=n;++i)&#10;        	sum[i][j]+=sum[i-1][j];//每一列再求个前缀和&#10;</code></pre> <p>在两个维度分别做，实现了二维的前缀和。</p> <p>类似的，二进制下的高维前缀和可以写成</p> <pre><code>for(int i=0;i&lt;n;++i)&#10;    for(int S=0;S&lt;(1&lt;&lt;n);++S)&#10;        if(S&gt;&gt;i&amp;1)f[S]+=f[S^(1&lt;&lt;i)];</code></pre> <p><strong>例题：</strong><a target="_blank" rel="noopener noreferrer" href="https://www.luogu.com.cn/problem/P5495">P5495 【模板】Dirichlet 前缀和 - 洛谷</a></p> <p><img src="/images/acm/h4ocw3d2.png" alt="" loading="lazy" decoding="async"></p> <p>质因数分解后变成了高维前缀和问题，每个质因子是一个维度。</p> <pre><code>for(int i=1;i&lt;=cnt;++i)&#10;	for(int j=1;j*pr[i]&lt;=n;++j)&#10;		a[pr[i]*j]+=a[j];</code></pre>             </div>
