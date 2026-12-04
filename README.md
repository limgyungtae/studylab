# 공정안전 스터디랩

화공안전기술사·산업안전지도사(화공안전) 공부를 위해, 글로는 잘 그려지지 않는 공정안전 개념을 단계별 애니메이션과 개념 노트로 정리하는 사이트입니다.

## 폴더 구조

```
docs/                    공개 사이트 (GitHub Pages가 이 폴더를 게시)
  index.html             홈
  viz/index.html         시각화 목록과 재생 화면 (#아이디로 바로 열기)
  notes/                 개념 노트
  about.html             안내 · 이용 시 주의
  assets/site.css        공통 스타일
  assets/viz-kit.js      애니메이션 공통 도구 (등록, 재생기)
  assets/anims/*.js      애니메이션 모듈 (사이트와 claude.ai 라이브러리가 함께 씀)
artifacts/               claude.ai에 올린 페이지의 원본
  viz-library/index.html 시각화 라이브러리 (요청함 포함)
  safety-study-dashboard.html  학습 대시보드
```

## 새 시각화 추가

1. `docs/assets/anims/<아이디>.js`를 만들고 `Viz.register({ id, title, category, summary, tags, added, poster, mount })`를 호출합니다.
2. `docs/index.html`, `docs/viz/index.html`, `artifacts/viz-library/index.html`에 `<script src>` 줄을 추가합니다.
3. 관련 개념 노트가 있으면 `docs/notes/`에 쓰고 노트 목록에 연결합니다.

## 로컬에서 보기

```powershell
python -m http.server 8770 --directory docs
```

브라우저에서 http://127.0.0.1:8770 을 엽니다.

## 주의

모든 내용은 학습용 참고 자료입니다. 법령과 기준은 원문을 확인하세요.
