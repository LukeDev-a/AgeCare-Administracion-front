import { useAuth } from '../../auth/AuthContext';
import { useState } from 'react';
import { CaregiversPanel } from './CaregiversPanel';
import { ProductsPanel } from './ProductsPanel';
import { marketStyles as s } from './marketStyles';

export function MarketplacePage() {
  const {user} = useAuth();
  const [tab, setTab] = useState<'products' | 'caregivers' | 'doctors'>('products');
  return <div className="tw:space-y-6 tw:text-base tw:leading-relaxed tw:text-ink">
    <header className={s.panel}>
      <h2 className={s.heading}>Catálogos del marketplace</h2>
      <p className={`tw:mt-2 tw:max-w-3xl ${s.muted}`}>Consulta los productos y los perfiles profesionales. Cada sección tiene sus propios filtros y acciones de revisión.</p>
      <div className={`tw:mt-6 ${s.actions}`} role="group" aria-label="Secciones del marketplace">
        <button type="button" aria-pressed={tab === 'products'} className={`${s.button} ${tab === 'products' ? s.primary : ''}`} onClick={() => setTab('products')}>Productos</button>
        <button type="button" aria-pressed={tab === 'caregivers'} className={`${s.button} ${tab === 'caregivers' ? s.primary : ''}`} onClick={() => setTab('caregivers')}>Cuidadoras</button>
        {user?.role === 'admin' && <button type="button" aria-pressed={tab === 'doctors'} className={`${s.button} ${tab === 'doctors' ? s.primary : ''}`} onClick={() => setTab('doctors')}>Médicos</button>}
      </div>
    </header>
    {tab === 'products' ? <ProductsPanel /> : <CaregiversPanel key={tab} profession={tab === 'doctors' ? 'doctor' : 'caregiver'} />}
  </div>;
}
