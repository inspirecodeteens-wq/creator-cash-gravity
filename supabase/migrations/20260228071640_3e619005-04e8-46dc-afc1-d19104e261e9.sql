
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TABLE public.growth_plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_name TEXT NOT NULL DEFAULT 'Untitled',
  niche TEXT,
  product_type TEXT,
  target_audience TEXT,
  price NUMERIC,
  income_goal NUMERIC,
  close_rate NUMERIC,
  market_validation JSONB,
  offer_engineering JSONB,
  revenue_math JSONB,
  traffic_strategy JSONB,
  execution_roadmap JSONB,
  content_plan JSONB,
  presell_page JSONB,
  current_stage TEXT NOT NULL DEFAULT 'market_validation',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.growth_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own growth plans" ON public.growth_plans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create own growth plans" ON public.growth_plans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own growth plans" ON public.growth_plans FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own growth plans" ON public.growth_plans FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all growth plans" ON public.growth_plans FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_growth_plans_updated_at BEFORE UPDATE ON public.growth_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
