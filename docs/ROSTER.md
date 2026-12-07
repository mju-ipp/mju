# docs/ROSTER.md — 명단 등록·코드 발급·졸업 처리 (화면 없이)

> 2026-12-07 관리자 '명단 등록·추가' 화면(CSV 일괄등록·학생 1명 추가·기수 일괄 이동)을 삭제함(ba41b62). 서버 함수는 남김.
> 이 문서는 2027 신입 등록·졸업 때 화면 없이 처리하는 방법. 실제 이름·전화는 여기 적지 않는다.

## 남아 있는 서버 함수 (근거: sql/24·28·33, 운영 함수 존재·관리자 가드는 12/7 SQL Editor에서 확인)
| 함수 | 하는 일 | 가드 |
|---|---|---|
| `bulk_upsert_student_roster(p_rows jsonb, p_center_id uuid default null)` | 학생 명단 넣기. 학번 → 이름+전화 → 이름 순으로 이미 있으면 건너뜀. center_id·name_norm 서버가 채움. `p_rows` 키 중 students 실제 컬럼만 들어감(job_keys 는 JSON 배열) | `is_super_admin()` 또는 `current_admin_center()` 아니면 `not_admin` |
| `issue_student_code(p_name, p_phone, p_center_id default null)` | 초대코드 발급. 같은 센터·이름·전화의 활성 코드가 있으면 그 코드를 돌려줌, 없으면 `gen_join_code()`로 새로 만들어 `student_codes`에 넣음 | 같음 |
| `graduate_cohort(p_from, p_to, p_set_completed default false)` | `students`·`registrations` 의 `cohort` 를 p_from → p_to 로 바꿈. p_set_completed=true 면 `status='수료'` | 같음, 센터는 `current_admin_center()` 고정 |

세 함수 모두 SECURITY DEFINER 이고 안에서 관리자인지 본다. `anon` 실행 권한은 열려 있지만 함수 안 가드에서 막힌다(12/7 확인).

## 길 1. Supabase SQL Editor 에서 처리 (지금 쓸 길)
관리자 콘솔 탭은 Aside Vault 자동입력 때문에 page.evaluate 가 막혀서, Aside 가 대신할 때는 SQL Editor 를 쓴다.
SQL Editor 는 postgres 로 돌아서 `auth.uid()` 가 비어 있으므로 위 함수를 그냥 부르면 `not_admin` 이 난다 (함수 본문 기준).

### 1-a. 관리자 신원을 붙여 함수 부르기 (권장, 12/7 확인)
같은 트랜잭션 안에서 JWT 클레임을 관리자 것으로 두면 `auth.uid()` 가 그 값을 돌려준다(Supabase 의 auth.uid() 는 `request.jwt.claims` 의 sub 를 읽음).
```sql
begin;
-- :admin_uid = admin_users 의 내 user_id (select user_id from admin_users where role='super_admin' ...)
select set_config('request.jwt.claims', json_build_object('sub', :'admin_uid', 'role', 'authenticated')::text, true);
select public.bulk_upsert_student_roster(
  '[{"name":"<이름>","student_no":"<학번>","phone":"<휴대폰>","cohort":"2027","company":"<소속기업>","job_keys":["<직무키>"]}]'::jsonb);
select public.issue_student_code('<이름>', '<휴대폰 숫자만>');   -- 한 명씩, 돌려받은 코드를 학생에게 안내
-- 졸업: select public.graduate_cohort('2026', '졸업·2026', true);
commit;
```
- 먼저 `begin; set_config…; select public.current_admin_center(); rollback;` 으로 센터 id 가 나오는지 확인하고 쓴다. 12/7 SQL Editor 에서 admin_users 의 user_id 로 claims·role 을 붙이면 current_admin_center() 가 값을 돌려주는 것을 확인함(rollback, 쓰기 없음).
- 함수가 건너뛴 행은 `count` 에 안 잡힌다. 넣은 뒤 `select name, cohort, company from students where cohort='2027'` 로 확인.

### 1-b. 직접 SQL (1-a 가 안 될 때)
함수 본문과 같은 일을 직접 한다. center_id 는 명지대 센터 것.
```sql
-- 센터
select id from centers where slug = 'mju';
-- 학생 넣기 (이미 있으면 건너뛰기: 학번 기준)
insert into students (center_id, name, name_norm, student_no, phone, cohort, company, job_keys)
select :'center', '<이름>', replace(lower('<이름>'), ' ', ''), '<학번>', '<숫자만 전화>', '2027', '<소속기업>', array['<직무키>']
where not exists (select 1 from students where center_id = :'center' and student_no = '<학번>');
-- 초대코드 (같은 사람 활성 코드가 있으면 그걸 쓴다)
insert into student_codes (name, phone, code, center_id)
select '<이름>', '<숫자만 전화>', gen_join_code(), :'center'
where not exists (select 1 from student_codes where center_id = :'center' and name = '<이름>' and phone = '<숫자만 전화>' and active)
returning code;
-- 졸업
update students      set cohort = '졸업·2026', status = '수료' where center_id = :'center' and cohort = '2026';
update registrations set cohort = '졸업·2026'                 where center_id = :'center' and cohort = '2026';
```
- students 컬럼 이름(job_keys 배열, status 등)은 sql/27 기준이며 운영 스키마와 다를 수 있음 (미확인: 넣기 전에 `select column_name from information_schema.columns where table_name='students'` 로 확인).
- registrations 에 status 컬럼이 있으면 함수처럼 '수료'를 같이 넣을지 정해야 함 (미확인).

## 길 2. 화면 되살리기
삭제 직전 화면은 `git show ba41b62^:admin.html` 에 있다(섹션 `sec-onboard`, JS `bulkBuild`·`populateAddStudentPickers`·`gr-go`·`as-add`). 되살리면 TAB_KEYS·TAB_GROUP·GROUP_SUBS 의 'onboard'와 TAB_ALIAS 의 `onboard: 'members'` 도 같이 되돌린다.

## 메모
- 명단을 넣어도 학생 앱 가입자 목록에는 학생이 코드로 가입해야 나타난다.
- 관리자 '명단' 화면 학생 줄의 [발급] 버튼(`issueCode`)은 코드에 남아 있다(12/7 코드 확인) — 이미 명단에 있는 학생의 코드는 거기서 낼 수 있다 (미확인: 눌러 보지는 않음).
