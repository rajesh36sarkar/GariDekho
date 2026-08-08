import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const images = [
  'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=500&q=80', // bike
  'https://images.unsplash.com/photo-1562157759-5284f04c2e28?w=500&q=80', // scooter
  'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=500&q=80', // car
  'https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=500&q=80', // rural scene
];

export default function ImageReel() {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % images.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full h-64 md:h-full relative rounded-xl overflow-hidden">
      {images.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-ink-950/10 to-transparent flex items-end justify-center p-4">
        <p className="text-white text-lg font-bold text-center">{t('tagline')}</p>
      </div>
      <div className="absolute top-3 inset-x-0 flex justify-center gap-1.5">
        {images.map((_, i) => (
          <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/50'}`} />
        ))}
      </div>
    </div>
  );
}
