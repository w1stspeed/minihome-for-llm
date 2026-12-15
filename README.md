# minihome-for-llm

> 링크 하나를 LLM에게 주면, 내 사진과 글로 2000년대 감성의 도트 미니홈피가 만들어진다.

🚧 **시험 중입니다.** 틀과 지침은 갖춰졌고, 실제 사용자로 시험하고 있어요.

## 어떻게 쓰나요

1. 이 저장소 링크를 쓰고 있는 LLM(Muse 등)에게 붙여넣어요.
2. "내 미니홈 만들어줘"라고 말해요.
3. LLM이 인스타그램·스레드를 읽고 도트미, 내 방, 다이어리, 사진첩, 방명록, 쥬크박스를 채워서 페이지를 만들어 줘요.
4. 방이 마음에 안 들면 "방 다시 만들어줘"라고 하면 방만 새로 그려요.

샘플은 `sample/config.json`으로 채워져 있어요. 내려받아 로컬에서 보려면 폴더에서 아래 명령을 실행하고 `http://localhost:8000`을 열어요.

```bash
python3 -m http.server 8000
```

## 포크해서 내 저장소로 쓰기

GitHub 계정이 있으면 포크해서 내 미니홈을 내 저장소에 둘 수 있어요.

1. 오른쪽 위 **Fork**로 내 저장소를 만들어요.
2. LLM에게 **내 포크 링크**를 주고 "내 미니홈 만들어줘"라고 해요.
3. LLM이 만든 `config.json`과 `images/`를 내 포크에 올려요. 틀(`index.html`, `assets/`)은 그대로 둬요.
4. 내 포크의 **Settings → Pages**에서 `main` 브랜치를 고르면 `https://아이디.github.io/minihome-for-llm/` 주소로 공개돼요.

틀이 업데이트되면 내 포크에서 **Sync fork**를 누르면 돼요. 내 콘텐츠는 `config.json`과 `images/`에만 있어서 틀과 부딪히지 않아요.
**공개 저장소에 올린 config.json과 사진은 누구나 볼 수 있어요.** 올리기 전에 내용을 확인해요.

## 파일 안내

| 파일 | 내용 |
|---|---|
| [AGENTS.md](AGENTS.md) | LLM이 따르는 작업 지침 |
| [STYLE.md](STYLE.md) | 도트 이미지 규칙 |
| [config.example.json](config.example.json) | 내 데이터를 넣는 설정 파일 양식 |
| `index.html`, `assets/` | 미니홈 틀 (빌드 과정 없음) |
| `homes.json` | 미니홈을 여러 개 만들었을 때의 목록 (없어도 돼요) |
| `sample/` | 데모 데이터 |
| `docs/` | 만든 과정의 기획 기록 (지침 아님) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 제보·제안·PR 보내는 법 |

## 안내

이 프로젝트는 특정 서비스와 관련이 없는 독립 프로젝트예요. 2000년대 미니홈피 문화의 형식과 감성만 빌려 오고, 모든 그래픽은 새로 만들어요.

라이선스: [MIT](LICENSE)
