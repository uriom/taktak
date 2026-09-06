import { IAP } from '@/game/data/content';
import { isNative } from '@/game/platform';
import { selectSave, useGame } from '@/game/store';
import { Icon } from '@/components/Icon';

export function BankScreen() {
  const s = useGame(selectSave);
  const buy = useGame((g) => g.purchaseIap);
  const native = isNative();
  return (
    <div className="screen__scroll">
      <div className="card">
        <div style={{ fontSize: 15, fontWeight: 800 }}>Банк</div>
        <div className="dim" style={{ fontSize: 12, marginTop: 2 }}>Токены и GPU-часы за реальные деньги. Только ускорение — ничего эксклюзивного.</div>
        <div className="col gap-2" style={{ marginTop: 12 }}>
          {IAP.map((p) => {
            const owned = p.kind === 'non_consumable' && s.iapOwned[p.id] !== undefined;
            return (
              <div key={p.id} className="row gap-3 iap">
                <Icon id={p.icon} size={38} radius={10} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.25 }}>{p.name}</div>
                  <div className="mute" style={{ fontSize: 11.5, lineHeight: 1.35 }}>{p.desc}</div>
                </div>
                <button type="button" className="btn btn--sm btn--primary" disabled={owned} onClick={() => void buy(p.id)} title={native ? undefined : 'Доступно в сборке из магазина приложений'}>
                  {owned ? 'Куплено' : p.priceLabel}
                </button>
              </div>
            );
          })}
        </div>
        {!native ? <div className="mute" style={{ fontSize: 11, marginTop: 10 }}>Покупки активируются в приложении из App Store / Google Play после настройки магазина.</div> : null}
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
          Всё игровое покупается за токены и репутацию в разделе «Развитие». GPU-часы ⚡ также выпадают за ачивки, крупные заказы, события и ежедневные награды — платить не обязательно.
        </div>
      </div>
    </div>
  );
}
