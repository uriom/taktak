// Продавцы. У Куфара различаются частные лица и компании,
// у продавца есть дата регистрации, статус «онлайн» и счётчик объявлений.

export interface Seller {
  id: string;
  name: string;
  type: 'private' | 'company';
  since: string;
  online: boolean;
  phone: string;
  avatarColor?: string;
}

export const SELLERS: Seller[] = [
  { id: 's-vlad', name: 'Влад', type: 'private', since: '2022-04-01', online: true, phone: '+375291112233' },
  { id: 's-anna', name: 'Анна', type: 'private', since: '2019-09-14', online: false, phone: '+375292223344' },
  { id: 's-sergey', name: 'Сергей', type: 'private', since: '2021-01-20', online: true, phone: '+375293334455' },
  { id: 's-elena', name: 'Елена', type: 'private', since: '2020-06-03', online: false, phone: '+375294445566' },
  { id: 's-dmitry', name: 'Дмитрий', type: 'private', since: '2018-11-11', online: true, phone: '+375295556677' },
  { id: 's-technohouse', name: 'ТехноДом', type: 'company', since: '2017-03-22', online: true, phone: '+375172223344' },
  { id: 's-mebelgrad', name: 'МебельГрад', type: 'company', since: '2016-07-08', online: false, phone: '+375162334455' },
  { id: 's-autoplus', name: 'АвтоПлюс', type: 'company', since: '2015-05-19', online: true, phone: '+375173445566' },
];

export const SELLER_BY_ID = new Map(SELLERS.map((s) => [s.id, s]));
