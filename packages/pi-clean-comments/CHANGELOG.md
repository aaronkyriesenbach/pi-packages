# Changelog

## [0.12.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.11.0...pi-clean-comments-v0.12.0) (2026-12-14)


### Features

* better long/multiple comment handling ([d0d777c](https://github.com/aaronkyriesenbach/pi-packages/commit/d0d777cea0f37dae5385b5047d5d81b0266e2c72))

## [0.11.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.10.0...pi-clean-comments-v0.11.0) (2026-11-23)


### Features

* support Dockerfile, Justfile and other filename-matched comments ([cfeb243](https://github.com/aaronkyriesenbach/pi-packages/commit/cfeb2439fb1850a4075be76f71cec1f88ef42329))

## [0.10.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.9.0...pi-clean-comments-v0.10.0) (2026-11-12)


### Features

* support nix, tf, fish, conf, ini comments ([a06827d](https://github.com/aaronkyriesenbach/pi-packages/commit/a06827dc66d94b978f7ee58cac64e511afa1718f))

## [0.9.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.8.0...pi-clean-comments-v0.9.0) (2026-11-08)


### Features

* add lint/format hooks ([be7e4f9](https://github.com/aaronkyriesenbach/pi-packages/commit/be7e4f97c75eb0f9e5eaa9edab5470f3f27c9b4d))
* enable timeout for comment exception tool ([9e29dfe](https://github.com/aaronkyriesenbach/pi-packages/commit/9e29dfeeb979d3ae1574bfb9f1e7448511390eea))

## [0.8.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.7.0...pi-clean-comments-v0.8.0) (2026-11-07)


### Features

* block writes via python and node ([9e4b3f6](https://github.com/aaronkyriesenbach/pi-packages/commit/9e4b3f65a85ad25d3cc22eb41075d38698eb412e))

## [0.7.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.6.0...pi-clean-comments-v0.7.0) (2026-11-07)


### Features

* block bash writes to force through comment check ([4d56745](https://github.com/aaronkyriesenbach/pi-packages/commit/4d5674539d768c7077b05cfa9ee94d923deb4a17))

## [0.6.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.5.0...pi-clean-comments-v0.6.0) (2026-11-07)


### Features

* switch to npm trusted publishing ([097251f](https://github.com/aaronkyriesenbach/pi-packages/commit/097251fa46d8c62aa7c20bd4e1a6d7ec809858d7))

## [0.5.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.4.0...pi-clean-comments-v0.5.0) (2026-11-07)


### Features

* add pi-clean-comments config resolver ([21161ad](https://github.com/aaronkyriesenbach/pi-packages/commit/21161ad664b80d3fba9cf7b95ccbcab57226f5b9))
* add request_comment_exception bypass tool ([01e9ba2](https://github.com/aaronkyriesenbach/pi-packages/commit/01e9ba292bb6c8d487df2a6de2f00fc5124091da))
* allow threshold 0 to strip all comments ([e44502c](https://github.com/aaronkyriesenbach/pi-packages/commit/e44502c14fbebcd6635ee73a1d0e5c7eb68e5fa9))
* gate mode strips over-threshold comment blocks ([fea99bd](https://github.com/aaronkyriesenbach/pi-packages/commit/fea99bd3381282e018fe3f6ec126b6726a0e5a04))
* update docs ([a92b493](https://github.com/aaronkyriesenbach/pi-packages/commit/a92b493e9c0d3c0bdfbfac9dcf9b59bfae2b72de))

## [0.4.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.3.0...pi-clean-comments-v0.4.0) (2026-09-10)


### Features

* block comment detection for pi-clean-comments edit path ([eb4b5df](https://github.com/aaronkyriesenbach/pi-packages/commit/eb4b5df24388c096170d3ae59cd4de0a46b99e62))
* block comment detection for pi-clean-comments write path ([e15a974](https://github.com/aaronkyriesenbach/pi-packages/commit/e15a9742fdf746a1d4b22e06dbffa630b9872675))
* increase severity/variance in pi-clean-comments warnings ([cb763b8](https://github.com/aaronkyriesenbach/pi-packages/commit/cb763b8fc24f859650133b4fd99e21bd37f1bf53))
* lower coverage threshold, remove junk tests ([63eda26](https://github.com/aaronkyriesenbach/pi-packages/commit/63eda26c64fd90c1e54a30ebc4cd541721821d0d))
* scaffold pi-clean-comments as a full package ([f090992](https://github.com/aaronkyriesenbach/pi-packages/commit/f090992164857447de6fa7e63ff499872cc0a711)), closes [#8](https://github.com/aaronkyriesenbach/pi-packages/issues/8)
* update context ([30270c4](https://github.com/aaronkyriesenbach/pi-packages/commit/30270c4c474b8c43bcb63b59b3aaab409a665171))


### Bug Fixes

* document skipped pi-clean-comments v0.3.0 release ([2ab3ab4](https://github.com/aaronkyriesenbach/pi-packages/commit/2ab3ab495c92d10530830fdf65c90439a2bee012))
* recognize .dart and .ps1 in comment-token detection ([e0eea15](https://github.com/aaronkyriesenbach/pi-packages/commit/e0eea1525eec0a900897ed649811a1056647393a))

## [0.3.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.2.0...pi-clean-comments-v0.3.0) (2026-09-10)

> **Note:** this entry was never tagged or published. `pi-clean-comments-v0.3.0`
> already exists as a GitHub release/npm publish from an earlier, since-rewritten
> branch history (commit `4933a1c`), so release-please's attempt to reuse that
> tag for this content failed with a duplicate-tag error. The commits listed
> below actually shipped as `0.3.1` instead — see that entry for the real
> release record.


### Features

* block comment detection for pi-clean-comments edit path ([eb4b5df](https://github.com/aaronkyriesenbach/pi-packages/commit/eb4b5df24388c096170d3ae59cd4de0a46b99e62))
* block comment detection for pi-clean-comments write path ([e15a974](https://github.com/aaronkyriesenbach/pi-packages/commit/e15a9742fdf746a1d4b22e06dbffa630b9872675))
* increase severity/variance in pi-clean-comments warnings ([cb763b8](https://github.com/aaronkyriesenbach/pi-packages/commit/cb763b8fc24f859650133b4fd99e21bd37f1bf53))
* lower coverage threshold, remove junk tests ([63eda26](https://github.com/aaronkyriesenbach/pi-packages/commit/63eda26c64fd90c1e54a30ebc4cd541721821d0d))
* scaffold pi-clean-comments as a full package ([f090992](https://github.com/aaronkyriesenbach/pi-packages/commit/f090992164857447de6fa7e63ff499872cc0a711)), closes [#8](https://github.com/aaronkyriesenbach/pi-packages/issues/8)
* update context ([30270c4](https://github.com/aaronkyriesenbach/pi-packages/commit/30270c4c474b8c43bcb63b59b3aaab409a665171))


### Bug Fixes

* recognize .dart and .ps1 in comment-token detection ([e0eea15](https://github.com/aaronkyriesenbach/pi-packages/commit/e0eea1525eec0a900897ed649811a1056647393a))

## [0.2.0](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.1.1...pi-clean-comments-v0.2.0) (2026-08-05)


### Features

* lower coverage threshold, remove junk tests ([52513b8](https://github.com/aaronkyriesenbach/pi-packages/commit/52513b866f7f5262a7c8baacaaf823725000707c))

## [0.1.1](https://github.com/aaronkyriesenbach/pi-packages/compare/pi-clean-comments-v0.1.0...pi-clean-comments-v0.1.1) (2026-08-02)


### Bug Fixes

* recognize .dart and .ps1 in comment-token detection ([893322b](https://github.com/aaronkyriesenbach/pi-packages/commit/893322b504edcf816044340469d134cc444be98d))

## 0.1.0 (2026-08-02)


### Features

* scaffold pi-clean-comments as a full package ([f5689d5](https://github.com/aaronkyriesenbach/pi-packages/commit/f5689d5baf90aa33909ad525193c9f15f03e840e)), closes [#8](https://github.com/aaronkyriesenbach/pi-packages/issues/8)
