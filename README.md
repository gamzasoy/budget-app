# 가계부

나만 쓰는 휴대폰용 가계부 웹앱(PWA). 데이터는 이 기기의 브라우저에만 저장됩니다.
계획과 로드맵은 [PLAN.md](PLAN.md)에 있습니다.

## 개발

```bash
npm install
npm run dev      # 개발 서버 (같은 와이파이의 휴대폰에서 보려면: npm run dev -- --host)
npm test         # 단위 테스트
npm run build    # dist/ 에 빌드
```

## 휴대폰에 설치하기

1. GitHub Pages에 배포합니다 (아래).
2. 휴대폰 브라우저로 `https://<GitHub 아이디>.github.io/budget-app/` 을 엽니다.
3. iPhone은 Safari **공유 → 홈 화면에 추가**, Android는 Chrome **⋮ → 홈 화면에 추가(앱 설치)**.

## GitHub Pages 배포

`main` 브랜치에 push하면 `.github/workflows/deploy.yml`이 자동으로 빌드하고 배포합니다.
처음 한 번만 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿔 주세요.
(비공개 저장소의 Pages는 GitHub 유료 플랜에서만 됩니다. 무료라면 저장소를 공개로 바꿔도
가계부 데이터는 각 기기에만 있어서 다른 사람에게 보이지 않습니다.)

## 백업

설정 → **백업 파일 저장**을 누르면 휴대폰 공유 창이 열립니다. 파일 앱, 메일, 카카오톡 "나와의 채팅" 등에
저장해 두세요. 복원하려면 설정 → **백업에서 복원**으로 그 파일을 고르면 됩니다.
