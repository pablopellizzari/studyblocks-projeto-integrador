import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { PETS } from '../shared/collection.mjs';
import { PET_THUMBNAILS } from './collection-assets.js';
import { Pet } from './Pet.jsx';
import './collection.css';

export function Collection({state,act}) {
  const [selecting,setSelecting]=useState(false);

  async function selectPet(petId) {
    if(selecting)return;
    setSelecting(true);
    try{await act('settings.save',{petId});}
    finally{setSelecting(false);}
  }

  return <section className="collection-grid" aria-label="Pets">
    {PETS.map(pet=>{
      const selected=state.settings.petId===pet.id;
      const thumbnail=PET_THUMBNAILS[pet.id];
      return <article key={pet.id} data-item-id={'pet:'+pet.id} className={'card collection-item'+(selected?' item-equipped':'')}>
        <div className="collection-art">
          {thumbnail?<img className="collection-pet-art" src={thumbnail} alt=""/>:
            <Pet petId={pet.id} name={pet.name} reducedMotion/>}
        </div>
        <div className="collection-item-copy">
          <h2>{pet.name}</h2>
          <button type="button" className={'button '+(selected?'secondary':'primary')} disabled={selected||selecting}
            onClick={()=>selectPet(pet.id)}>
            {selected?<><Check size={15}/>Em uso</>:'Usar pet'}
          </button>
        </div>
      </article>;
    })}
  </section>;
}
