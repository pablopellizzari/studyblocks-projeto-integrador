import test from 'node:test';
import assert from 'node:assert/strict';
import { dragPoint,dragBounds } from '../shared/window-drag.mjs';
import { subjectMenuLayout } from '../shared/widget-layout.mjs';

test('arraste usa deslocamento absoluto do mouse sem acumular a mudança da janela',()=>{
  const origin={point:{x:900,y:400},bounds:{x:800,y:200,width:220,height:286}},area={x:0,y:0,width:1920,height:1080};
  assert.deepEqual(dragBounds(origin,{x:800,y:450},area),{x:700,y:250,width:220,height:286});
  assert.equal(dragBounds(origin,{x:750,y:450},area).x,650);
});
test('arraste respeita limites e monitores à esquerda ou acima do principal',()=>{
  const origin={point:{x:100,y:100},bounds:{x:0,y:0,width:220,height:286}},area={x:-1920,y:-1080,width:1920,height:1080};
  assert.deepEqual(dragBounds(origin,{x:-5000,y:-5000},area),{x:-1920,y:-1080,width:220,height:286});
  assert.deepEqual(dragBounds(origin,{x:5000,y:5000},area),{x:-220,y:-286,width:220,height:286});
});
test('coordenadas inválidas são rejeitadas antes de mover a janela',()=>{
  for(const point of [null,{}, {x:NaN,y:0},{x:Infinity,y:1},{x:1,y:'2'},{x:100001,y:0}])assert.throws(()=>dragPoint(point));
  assert.deepEqual(dragPoint({x:-22.4,y:32.6}),{x:-22,y:33});
});

test('menu de matérias abre inteiro nos três modos e preserva a posição do seletor na tela',()=>{
  const monitor={x:-1280,y:-40,width:1280,height:760};
  for(const [width,height,top,bottom] of [[1180,650,134,172],[500,218,167,205],[240,112,44,70],[240,256,44,70]]){
    for(const y of [monitor.y,36,monitor.y+monitor.height-height]){
      const widget={x:-width,y,width,height};
      const layout=subjectMenuLayout(widget,monitor,{top,bottom,height:360});
      assert.equal(layout.height,360);
      assert.equal(layout.bounds.y+layout.viewTop,y);
      assert.equal(layout.bounds.x,widget.x);
      assert.equal(layout.bounds.width,width);
      assert.equal(layout.viewHeight,height);
      assert.ok(layout.bounds.y>=monitor.y);
      assert.ok(layout.bounds.y+layout.bounds.height<=monitor.y+monitor.height);
      const menuTop=layout.top+layout.bounds.y;
      assert.ok(menuTop+layout.height<=y+top||menuTop>=y+bottom);
    }
  }
});

test('menu de matérias limita o tamanho ao monitor mantendo espaço para rolagem',()=>{
  const widget={x:20,y:24,width:240,height:112},monitor={x:0,y:0,width:640,height:480};
  const layout=subjectMenuLayout(widget,monitor,{top:42,bottom:68,height:1600});
  assert.ok(layout.height>250&&layout.height<1600);
  assert.ok(layout.top+layout.height<=layout.bounds.height);
  assert.throws(()=>subjectMenuLayout(widget,monitor,{top:80,bottom:40,height:90}),/seletor/);
});
