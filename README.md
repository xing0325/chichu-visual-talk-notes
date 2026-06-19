# Chichu Visual Talk V2

一个替代 PPT 的静态分享网站。V2 更接近原始笔记的叙述逻辑，并补充了灵感来源和更多过程素材。

本地预览：

```bash
python -m http.server 4173
```

部署方式：

```bash
git init
git add .
git commit -m "Launch narrative visual talk site"
gh repo create chichu-visual-talk-notes --public --source . --push
gh api -X POST repos/xing0325/chichu-visual-talk-notes/pages -f source.branch=main -f source.path=/
```
