-- 99_cleanup_removed_features.sql — 2026-12-07 운영 적용 완료 (Supabase SQL Editor, 사용자 확인 '지워')
-- 앱에서 지운 기능(1:1 상담·만족도/행사 설문·투표·채용공고·선배 사례·기업 진행단계·지원자 가입)의 서버 잔재 정리.
-- 적용 전 건수: 상담 0·상담글 0·설문 0·응답 0·기업설문 0·투표 0·투표응답 0·채용공고 0·선배 사례 16·진행단계 2·지원자 가입 0.
-- 선배 사례 16건·진행단계 2건은 적용 전에 JSON 으로 백업(Aside 세션 산출물 backup_2026-12-07_success_cases_company_stages.json).
-- 남긴 것: 명단·초대코드·출결·공지·대화방·자료·FAQ(qna_posts)·기업 정보·센터/관리자 발급·명단 등록/졸업 함수·fieldtask-reminders 크론.
begin;
create or replace function public.admin_stats()
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v jsonb; v_center uuid; v_super boolean;
begin
  v_super  := is_super_admin();
  v_center := current_admin_center();
  if not v_super and v_center is null then
    return jsonb_build_object('students_total', 0, 'students_matched', 0, 'consult_open', 0, 'tasks_due3', 0);
  end if;
  -- (12/7) 1:1 상담 기능 삭제 — consult_open 은 호환용으로 0 고정
  select jsonb_build_object(
    'students_total',   (select count(*) from students where v_super or center_id = v_center),
    'students_matched', (select count(*) from students where company is not null and (v_super or center_id = v_center)),
    'consult_open',     0,
    'tasks_due3',       (select count(*) from tasks where due_date between current_date and current_date + 3 and (v_super or center_id = v_center))
  ) into v;
  return v;
end; $function$;
drop function if exists public.add_consultation_message(uuid, text);
drop function if exists public.create_consultation(text, text, text);
drop function if exists public.get_consultation(uuid);
drop function if exists public.member_add_consultation_message(text, uuid, text);
drop function if exists public.member_create_consultation(text, text);
drop function if exists public.member_get_consultation(text, uuid);
drop function if exists public.my_company_stage(text);
drop function if exists public.poll_results(uuid);
drop function if exists public.register_applicant(text, jsonb);
drop function if exists public.submit_company_survey_response(text, text, jsonb);
drop function if exists public.submit_poll_vote(uuid, jsonb, text);
drop function if exists public.submit_survey_answer(uuid, jsonb, text, text, text);
drop table if exists public.consultation_messages cascade;
drop table if exists public.consultations cascade;
drop table if exists public.survey_answers cascade;
drop table if exists public.surveys cascade;
drop table if exists public.company_survey_responses cascade;
drop table if exists public.poll_votes cascade;
drop table if exists public.polls cascade;
drop table if exists public.job_postings cascade;
drop table if exists public.success_cases cascade;
drop table if exists public.company_stages cascade;
commit;
-- 12/7 추가 적용(교차검증 뒤, 사용자 '어 해줘'): 옛 설문 응답 표(0건, RLS 켜짐, 참조 함수 없음)
drop table if exists public.survey_responses cascade;
