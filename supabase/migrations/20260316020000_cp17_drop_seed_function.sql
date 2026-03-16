-- CP17: Remove seed function from production to prevent data manipulation
-- The seed_cp14_demo_data function runs with SECURITY DEFINER privileges and
-- can insert/delete workflow data. It should not be available in production.

DROP FUNCTION IF EXISTS public.seed_cp14_demo_data(boolean);
