-- Thêm tọa độ địa lý (latitude, longitude) cho bảng properties để hiển thị trên /ban-do

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS latitude  double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;

CREATE INDEX IF NOT EXISTS properties_coords_idx
  ON public.properties (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

