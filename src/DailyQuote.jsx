import React from 'react';
import './daily-quote.css';

export function DailyQuote({quote}) {
  if(!quote)return null;
  return <figure className="daily-quote" aria-label="Reflexão do dia" data-quote-id={quote.id}>
    <blockquote>“{quote.text}”</blockquote>
    <figcaption title={`${quote.work} · tradução livre`}>— {quote.author}</figcaption>
  </figure>;
}
