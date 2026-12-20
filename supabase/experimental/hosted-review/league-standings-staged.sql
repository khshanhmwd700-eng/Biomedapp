-- OPTIONAL staging-only cutover. Deploy only with aggregate-reading Atlas client.
BEGIN;
CREATE FUNCTION public.bio_league_standings(p_season uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH final_season AS (
   SELECT s.id FROM public.bio_seasons s
   WHERE s.id=p_season AND statement_timestamp()>=s.closing
     AND auth.uid() IS NOT NULL AND public.bio_rank() IS NOT NULL
     AND public.bio_can('6','view') AND public.bio_available('6')
 ), totals AS (
   SELECT t.id,t.university,t.squad,count(m.judge)::int AS reviews,
     avg(m.design+m.evidence+m.clarity) AS average
   FROM final_season f JOIN public.bio_teams t ON t.season=f.id
   LEFT JOIN public.bio_scores m ON m.team=t.id AND m.season=f.id
   GROUP BY t.id,t.university,t.squad
 ), ranked AS (
   SELECT *, CASE WHEN average IS NOT NULL THEN rank() OVER(ORDER BY average DESC NULLS LAST) END AS rank
   FROM totals
 )
 SELECT jsonb_build_object('closed',EXISTS(SELECT FROM final_season),'standings',
  coalesce((SELECT jsonb_agg(
   jsonb_build_object('team', id,'university',university,'squad',squad,'reviews',reviews,'average',average,'rank',rank)
   ORDER BY rank NULLS LAST, university,squad,id) FROM ranked),'[]'::jsonb));
$$;
REVOKE ALL ON FUNCTION public.bio_league_standings(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bio_league_standings(uuid) TO authenticated;
-- Keep only an assigned judge's own raw work, never broadly release notes or judge IDs.
DROP POLICY publish ON public.bio_scores;
CREATE POLICY judge_own_score ON public.bio_scores FOR SELECT TO authenticated
 USING(judge=auth.uid() AND public.bio_rank() IN ('reviewer','editor','content_manager','super_admin','owner'));
COMMIT;
