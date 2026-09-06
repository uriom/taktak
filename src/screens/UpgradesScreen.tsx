import { useMemo, useState } from 'react';
import { ITEMS_BY_CATEGORY, ITEMS_BY_ID } from '@/game/data/items';
import { PRODUCTS } from '@/game/data/orders';
import { fmt, fmtFixed, plural } from '@/game/engine/format';
import { canBuyItem, canBuyProduct, housingUpkeep, itemCost, itemMaxLevel, locPerTap, moodDecay, passiveIncome, productCost, productsFocusDrain, productsMoodDrain, regen } from '@/game/engine/formulas';
import { selectSave, useGame } from '@/game/store';
import type { Item, ItemCategory, Product, SaveData } from '@/game/types';
import { Icon } from '@/components/Icon';
import { Fact, KV, Sheet, SheetTitle } from '@/components/ui';

type Chip = 'products' | ItemCategory;
const CHIPS: { id: Chip; label: string }[] = [
  { id: 'products', label: 'Продукты' }, { id: 'skill', label: 'Навыки' }, { id: 'hardware', label: 'Железо' }, { id: 'housing', label: 'Жильё' }, { id: 'style', label: 'Образ' },
];
const HELP: Record<Chip, string> = {
  products: 'Продукты приносят токены сами — даже пока ты не в игре (в офлайне на 60 % до 8 часов). Взамен каждый требует немного фокуса и настроения. Если статы упадут ниже 20, доход просядет. «Деплой и CI/CD», «Работа с LLM API» и «AI-агенты» усиливают пассив.',
  skill: 'Навыки — главный источник силы и единственный раздел, где ты получаешь знания, а не только цифры. Каждый навык объясняет реальную вещь из работы с ИИ и кодом. Покупаются один раз.',
  hardware: 'Железо поднимает строки за тап. Прокачивается по уровням: каждый следующий дороже. Премиальные позиции за ⚡ GPU-часы — их дают ачивки, крупные заказы и события.',
  housing: 'Эффекты даёт только тот адрес, где ты живёшь, но купленное остаётся навсегда — переезд бесплатный. Аренда списывается каждую секунду и растёт с уровнем жилья мягче, чем его бонусы.',
  style: 'Образ даёт репутацию, мелкие бонусы к коду и замедляет выгорание. Любая покупка сама по себе поднимает настроение — приятные мелочи работают.',
};

function snapshot(s: SaveData) {
  const r = regen(s);
  return { loc: locPerTap(s, false), energyRegen: r.energy, focusRegen: r.focus, moodNet: r.mood - moodDecay(s), passive: passiveIncome(s), upkeep: housingUpkeep(s) };
}

function effectChips(it: Item) {
  const e = it.effects, out: string[] = [];
  if (e.locPerTap) out.push(`+${e.locPerTap} строк`);
  if (e.locMult) out.push(`строки ×${e.locMult.toFixed(2)}`);
  if (e.tokenMult) out.push(`◈ ×${e.tokenMult.toFixed(2)}`);
  if (e.critChance) out.push(`крит +${Math.round(e.critChance * 100)}%`);
  if (e.energyRegen) out.push(`энергия +${e.energyRegen}/с`);
  if (e.focusRegen) out.push(`фокус +${e.focusRegen}/с`);
  if (e.moodRegen) out.push(`настроение +${e.moodRegen}/с`);
  if (e.moodDecayMult && e.moodDecayMult < 1) out.push(`выгорание −${Math.round((1 - e.moodDecayMult) * 100)}%`);
  if (e.passiveMult) out.push(`пассив ×${e.passiveMult.toFixed(2)}`);
  if (e.orderSpeedMult) out.push(`заказы быстрее на ${Math.round((1 - e.orderSpeedMult) * 100)}%`);
  if (e.orderRiskDelta) out.push(`риск −${Math.round(e.orderRiskDelta * 100)}%`);
  if (e.orderRewardMult) out.push(`награда ×${e.orderRewardMult.toFixed(2)}`);
  if (e.repMult) out.push(`репутация ×${e.repMult.toFixed(2)}`);
  if (e.upkeepMult) out.push(`аренда −${Math.round((1 - e.upkeepMult) * 100)}%`);
  if (e.maxEnergy) out.push(`макс. энергия +${e.maxEnergy}`);
  if (e.maxFocus) out.push(`макс. фокус +${e.maxFocus}`);
  if (e.maxMood) out.push(`макс. настроение +${e.maxMood}`);
  if (e.tapEnergyDiscount) out.push(`тап дешевле на ${e.tapEnergyDiscount}`);
  if (it.upkeepPerSec) out.push(`аренда ${it.upkeepPerSec}/с`);
  return out;
}

export function UpgradesScreen() {
  const [chip, setChip] = useState<Chip>('products');
  return (
    <>
      <div className="chips">
        {CHIPS.map((c) => <button key={c.id} type="button" className={`chip${c.id === chip ? ' chip--active' : ''}`} onClick={() => setChip(c.id)}>{c.label}</button>)}
      </div>
      {chip === 'products' ? <ProductsList /> : <ItemsList category={chip} key={chip} />}
    </>
  );
}

function ProductsList() {
  const s = useGame(selectSave);
  const buy = useGame((g) => g.buyProduct);
  const [sel, setSel] = useState<Product | null>(null);
  const income = passiveIncome(s), upkeep = housingUpkeep(s), net = income - upkeep;
  const count = Object.values(s.products).reduce((a, b) => a + b, 0);
  const drain = productsFocusDrain(s), fr = regen(s).focus, fnet = fr - drain;
  return (
    <>
      <div className="screen__scroll">
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="dim" style={{ fontSize: 12.5 }}>Чистый доход в секунду</span>
            <span className="mono" style={{ fontSize: 20, fontWeight: 800, color: net < 0 ? 'var(--danger)' : 'var(--accent)' }}>◈ {fmt(net)}</span>
          </div>
          {upkeep > 0 ? <KV k="в т.ч. аренда жилья" v={`−${fmt(upkeep)}/с`} /> : null}
          <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>
            {count === 0 ? 'Пока ничего не приносит токены без твоего участия.' : `${count} ${plural(count, 'продукт работает', 'продукта работают', 'продуктов работают')} на тебя.`}
          </div>
          {count > 0 ? (
            <>
              <div className="divider" />
              <KV k="Фокус: восстановление" v={`+${fmtFixed(fr)}/с`} />
              <KV k="Фокус: обслуживание продуктов" v={`−${fmtFixed(drain)}/с`} />
              <KV k="Фокус итого" v={`${fnet >= 0 ? '+' : '−'}${fmtFixed(Math.abs(fnet))}/с`} color={fnet < 0 ? 'var(--danger)' : 'var(--accent)'} />
              <KV k="Настроение: обслуживание" v={`−${fmtFixed(productsMoodDrain(s), 3)}/с`} />
              {fnet < 0 ? <div className="dim" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 1.45 }}>Продуктов больше, чем ты выдерживаешь: фокус утекает. Прокачай жильё, монитор или кресло — иначе просядут и доход, и сила тапа.</div> : null}
            </>
          ) : null}
        </div>
        <div className="section-title">Каталог</div>
        {PRODUCTS.map((p) => {
          const n = s.products[p.id] ?? 0;
          const locked = s.level < p.levelReq || s.stats.reputation < p.repReq;
          const cost = productCost(p, n);
          const payback = cost / p.incomePerSec;
          return (
            <button key={p.id} type="button" className={`row-item${n > 0 ? ' row-item--owned' : ''}`} onClick={() => setSel(p)}>
              <Icon id={p.icon} size={46} radius={12} />
              <div className="row-item__body">
                <div className="row-item__title"><span className="ellipsis">{p.name}</span>{n > 0 ? <span className="badge badge--accent">×{n}</span> : null}{locked ? <Icon id="ui-lock" size={16} radius={4} /> : null}</div>
                <div className="row-item__desc ellipsis">{p.desc}</div>
                <div className="row-item__meta">
                  <span className="badge badge--accent">+{fmt(p.incomePerSec)} ◈/с</span>
                  <span className="badge">окупится за {Math.round(payback / 60)} мин</span>
                  {locked ? <span className="badge badge--danger">{s.level < p.levelReq ? `${p.levelReq} ур.` : `${p.repReq} реп.`}</span>
                    : <span className={`price${s.tokens < cost ? ' price--cant' : ''}`}>◈ {fmt(cost)}</span>}
                </div>
              </div>
              <div className="row-item__side"><span className="lvl">{n >= p.maxCount ? 'макс' : `${n}/${p.maxCount}`}</span></div>
            </button>
          );
        })}
        <div className="section-title">Как это работает</div>
        <div className="card"><div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5 }}>{HELP.products}</div></div>
      </div>

      <Sheet open={sel !== null} onClose={() => setSel(null)} icon={sel?.icon} title={sel ? <SheetTitle title={sel.name} sub={sel.desc} /> : null}
        footer={sel ? (
          <button type="button" className="btn btn--primary btn--block" disabled={!canBuyProduct(s, sel)} onClick={() => buy(sel.id)}>
            {canBuyProduct(s, sel) ? `Запустить за ◈ ${fmt(productCost(sel, s.products[sel.id] ?? 0))}`
              : s.level < sel.levelReq ? `Нужен ${sel.levelReq} уровень` : s.stats.reputation < sel.repReq ? `Нужно ${sel.repReq} репутации`
              : (s.products[sel.id] ?? 0) >= sel.maxCount ? 'Максимум' : `Не хватает ◈ ${fmt(productCost(sel, s.products[sel.id] ?? 0) - s.tokens)}`}
          </button>
        ) : null}>
        {sel ? (
          <>
            <div style={{ marginBottom: 12 }}><Fact text={sel.fact} /></div>
            <KV k="Доход за штуку" v={`◈ ${fmt(sel.incomePerSec)}/с`} />
            <KV k="Обслуживание фокусом" v={`−${fmtFixed(sel.focusPerSec)}/с`} />
            <KV k="Обслуживание настроением" v={`−${fmtFixed(sel.moodPerSec, 4)}/с`} />
            <KV k="Окупаемость" v={`≈ ${Math.round(productCost(sel, s.products[sel.id] ?? 0) / sel.incomePerSec / 60)} мин`} />
            <KV k="У тебя" v={`${s.products[sel.id] ?? 0} из ${sel.maxCount}`} />
            <KV k="Цена следующего" v={`◈ ${fmt(productCost(sel, s.products[sel.id] ?? 0))}`} />
            <div className="dim" style={{ fontSize: 11.5, marginTop: 12 }}>Запуск займёт немного фокуса (обслуживание за 15 секунд вперёд).</div>
          </>
        ) : null}
      </Sheet>
    </>
  );
}

function ItemsList({ category }: { category: ItemCategory }) {
  const s = useGame(selectSave);
  const buy = useGame((g) => g.buyItem);
  const move = useGame((g) => g.moveHousing);
  const [selId, setSelId] = useState<string | null>(null);
  const items = ITEMS_BY_CATEGORY[category];
  const sel = selId ? ITEMS_BY_ID[selId] : undefined;
  return (
    <>
      <div className="screen__scroll">
        {items.map((it) => {
          const n = s.owned[it.id] ?? 0;
          const max = itemMaxLevel(it);
          const done = n >= max;
          const locked = s.level < it.levelReq || s.stats.reputation < it.repReq;
          const can = canBuyItem(s, it);
          const here = it.category === 'housing' && s.activeHousing === it.id;
          return (
            <button key={it.id} type="button" className={`row-item${n > 0 ? ' row-item--owned' : ''}${here ? ' row-item--active' : ''}`} onClick={() => setSelId(it.id)}>
              <Icon id={it.icon} size={46} radius={12} />
              <div className="row-item__body">
                <div className="row-item__title">
                  <span className="ellipsis">{it.name}</span>
                  {here ? <span className="badge badge--cyan">ты здесь</span> : null}
                  {locked ? <Icon id="ui-lock" size={16} radius={4} /> : null}
                </div>
                <div className="row-item__desc ellipsis">{it.desc}</div>
                <div className="row-item__meta">
                  {locked ? <span className="badge badge--danger">{s.level < it.levelReq ? `нужен ${it.levelReq} ур.` : `нужно ${it.repReq} реп.`}</span>
                    : done ? <span className="badge badge--accent">{max > 1 ? 'прокачано' : 'изучено'}</span>
                    : it.costGpu ? <span className={`price price--gpu${can ? '' : ' price--cant'}`}>⚡ {fmt(it.costGpu)}</span>
                    : <span className={`price${can ? '' : ' price--cant'}`}>◈ {fmt(itemCost(it, n))}</span>}
                  {n > 0 && max > 1 ? <span className="lvl">ур. {n}/{max}</span> : null}
                </div>
              </div>
              <div className="row-item__side"><span className="mute" style={{ fontSize: 10.5, textAlign: 'right', lineHeight: 1.35, maxWidth: 92 }}>{effectChips(it).slice(0, 3).join(' · ')}</span></div>
            </button>
          );
        })}
        <div className="section-title">Зачем это нужно</div>
        <div className="card"><div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5 }}>{HELP[category]}</div></div>
      </div>

      <Sheet open={!!sel} onClose={() => setSelId(null)} icon={sel?.icon} title={sel ? <SheetTitle title={sel.name} sub={sel.desc} /> : null}
        footer={sel ? (
          <div className="col gap-2">
            {sel.category === 'housing' && (s.owned[sel.id] ?? 0) > 0 && s.activeHousing !== sel.id ? <button type="button" className="btn btn--block" onClick={() => move(sel.id)}>Переехать сюда (бесплатно)</button> : null}
            <BuyButton item={sel} onBuy={() => buy(sel.id)} />
          </div>
        ) : null}>
        {sel ? <ItemDetails item={sel} /> : null}
      </Sheet>
    </>
  );
}

function BuyButton({ item, onBuy }: { item: Item; onBuy: () => void }) {
  const s = useGame(selectSave);
  const n = s.owned[item.id] ?? 0;
  if (n >= itemMaxLevel(item)) return <button type="button" className="btn btn--block" disabled>{itemMaxLevel(item) > 1 ? 'Максимальный уровень' : 'Уже изучено'}</button>;
  const cost = itemCost(item, n);
  const locked = s.level < item.levelReq || s.stats.reputation < item.repReq;
  const label = item.costGpu ? `⚡ ${fmt(item.costGpu)}` : `◈ ${fmt(cost)}`;
  const text = locked ? (s.level < item.levelReq ? `Нужен ${item.levelReq} уровень` : `Нужно ${item.repReq} репутации`)
    : (item.costGpu ? s.gpu < item.costGpu : s.tokens < cost) ? (item.costGpu ? `Не хватает ⚡ ${fmt(item.costGpu - s.gpu)}` : `Не хватает ◈ ${fmt(cost - s.tokens)}`)
    : item.category === 'skill' ? `Изучить за ${label}` : n > 0 ? `Улучшить до ур. ${n + 1} за ${label}` : `Купить за ${label}`;
  return <button type="button" className="btn btn--primary btn--block" disabled={!canBuyItem(s, item)} onClick={onBuy}>{text}</button>;
}

function ItemDetails({ item }: { item: Item }) {
  const s = useGame(selectSave);
  const n = s.owned[item.id] ?? 0;
  const before = useMemo(() => snapshot(s), [s]);
  const after = useMemo(() => snapshot({ ...s, owned: { ...s.owned, [item.id]: n + 1 }, activeHousing: item.category === 'housing' ? item.id : s.activeHousing }), [s, item, n]);
  const rows: { label: string; from: number; to: number; d: number; invert?: boolean }[] = [
    { label: 'Строк за тап', from: before.loc, to: after.loc, d: 1 },
    { label: 'Энергия в секунду', from: before.energyRegen, to: after.energyRegen, d: 2 },
    { label: 'Фокус в секунду', from: before.focusRegen, to: after.focusRegen, d: 2 },
    { label: 'Настроение в секунду', from: before.moodNet, to: after.moodNet, d: 3 },
    { label: 'Пассивный доход в секунду', from: before.passive, to: after.passive, d: 2 },
    { label: 'Аренда в секунду', from: before.upkeep, to: after.upkeep, d: 2, invert: true },
  ].filter((r) => Math.abs(r.to - r.from) > 1e-4);
  const chips = effectChips(item);
  return (
    <>
      <div style={{ marginBottom: 12 }}><Fact text={item.fact} /></div>
      <div className="row gap-2" style={{ flexWrap: 'wrap', marginBottom: 8 }}>{chips.map((c) => <span key={c} className="badge badge--purple">{c}</span>)}</div>
      {rows.length ? <div className="section-title" style={{ marginTop: 8 }}>{n > 0 ? 'После улучшения' : 'После покупки'}</div> : null}
      {rows.map((r) => {
        const good = r.invert ? r.to < r.from : r.to > r.from;
        return <KV key={r.label} k={r.label} v={<><span className="mute" style={{ fontWeight: 500 }}>{fmtFixed(r.from, r.d)} → </span><span style={{ color: good ? 'var(--accent)' : 'var(--danger)' }}>{fmtFixed(r.to, r.d)}</span></>} />;
      })}
      {itemMaxLevel(item) > 1 ? <KV k="Уровень" v={`${n} / ${itemMaxLevel(item)}`} /> : null}
      {item.levelReq > 1 ? <KV k="Требуется уровень" v={item.levelReq} /> : null}
      {item.repReq > 0 ? <KV k="Требуется репутация" v={item.repReq} /> : null}
    </>
  );
}
