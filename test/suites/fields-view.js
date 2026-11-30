// Field binding options, background grid, resizable textareas and moving connections
const { check, page } = require('../helpers');

module.exports = async function (browser, B) {
  // bind_fields and bind_text
  try {
    const p = await page(browser);
    const r = await p.evaluate(() => {
      const make = options => {
        const div = document.createElement('div');
        div.style.cssText = 'width:600px;height:300px;position:relative';
        document.body.appendChild(div);
        const df = new Drawflow(div);
        Object.assign(df, options);
        df.start();
        const id = df.addNode('a', 1, 1, 10, 10, 'a', { name: 'Ana', cfg: { url: 'u' }, n: 3 },
          '<input df-name><span df-cfg-url>x</span><p df-n>p</p><div contenteditable df-name></div>');
        return { df, id, el: div.querySelector('#node-' + id) };
      };
      const type = (df, el) => {
        const input = el.querySelector('input');
        input.value = 'Bia';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return df.getNodeFromId(1).data.name;
      };
      const normal = make({});
      const text = make({ bind_text: true });
      const off = make({ bind_fields: false });
      text.df.updateNodeDataFromId(text.id, { name: 'Caio', cfg: { url: 'v' }, n: 4 });
      return {
        normal: { input: normal.el.querySelector('input').value, span: normal.el.querySelector('span').textContent, editable: normal.el.querySelector('[contenteditable]').innerText, typed: type(normal.df, normal.el) },
        text: { span: text.el.querySelector('span').textContent, p: text.el.querySelector('p').textContent, input: text.el.querySelector('input').value },
        off: { input: off.el.querySelector('input').value, editable: off.el.querySelector('[contenteditable]').innerText, typed: type(off.df, off.el) },
      };
    });
    check(B, 'campos df-*: padrão igual ao anterior (texto não muda)', r.normal.input === 'Ana' && r.normal.span === 'x' && r.normal.editable === 'Ana' && r.normal.typed === 'Bia', r.normal);
    check(B, 'bind_text mostra os dados em p e span', r.text.span === 'v' && r.text.p === '4' && r.text.input === 'Caio', r.text);
    check(B, 'bind_fields false: nem preenche nem grava', r.off.input === '' && r.off.editable === '' && r.off.typed === 'Ana', r.off);
    await p.close();
  } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }

  // Background grid: canvas point 0 stays on a grid line after pan and zoom
  try {
    const p = await page(browser);
    const r = await p.evaluate(() => {
      const df = new Drawflow(document.getElementById('d'));
      df.grid_background = true;
      df.start();
      df.addNode('a', 0, 0, 0, 0, 'a', {}, 'A');
      const read = () => {
        const style = df.container.style;
        const size = parseFloat(style.getPropertyValue('--drawflow-grid-size'));
        const x = parseFloat(style.getPropertyValue('--drawflow-grid-x'));
        const node = document.getElementById('node-1').getBoundingClientRect();
        const box = df.container.getBoundingClientRect();
        // the node's border box starts at canvas 0 (its left/top), scaled
        return { size, offset: x, left: node.left - box.left - df.container.clientLeft };
      };
      const first = read();
      df.setZoom(1.3); df.setCanvasPosition(37, 11);
      const second = read();
      df.snap_grid = 25; df.updateGrid();
      const snapped = read();
      df.setGridBackground(false);
      return { first, second, snapped, off: df.container.classList.contains('drawflow-grid'), image: getComputedStyle(df.container).backgroundImage };
    });
    const near = (a, b) => Math.abs(a - b) < 1.5;
    check(B, 'grade acompanha pan e zoom', r.first.size === 20 && near(r.first.offset, r.first.left) && near(r.second.size, 26) && near(r.second.offset, r.second.left), r);
    check(B, 'grade usa snap_grid e desliga', near(r.snapped.size, 32.5) && !r.off && r.image === 'none', r);
    await p.close();
  } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }

  // Textarea: the resize corner does not drag the node; the lines follow the new size
  try {
    const p = await page(browser);
    await p.evaluate(() => {
      const df = new Drawflow(document.getElementById('d')); df.start(); window.df = df;
      df.addNode('a', 1, 1, 100, 100, 'a', {}, '<textarea style="width:120px;height:40px"></textarea>');
      df.addNode('b', 1, 1, 500, 100, 'b', {}, 'B');
      df.addConnection(1, 2, 'output_1', 'input_1');
    });
    const t = await p.locator('#node-1 textarea').boundingBox();
    await p.mouse.move(t.x + t.width - 4, t.y + t.height - 4); await p.mouse.down();
    await p.mouse.move(t.x + t.width + 60, t.y + t.height + 50, { steps: 5 });
    await p.mouse.up();
    const corner = await p.evaluate(() => [df.getNodeFromId(1).pos_x, df.getNodeFromId(1).pos_y]);
    await p.mouse.move(t.x + 20, t.y + 10); await p.mouse.down();
    await p.mouse.move(t.x + 60, t.y + 40, { steps: 5 });
    await p.mouse.up();
    const middle = await p.evaluate(() => df.getNodeFromId(1).pos_x);
    const r = await p.evaluate(async () => {
      document.querySelector('#node-1 textarea').style.height = '160px';
      await new Promise(resolve => setTimeout(resolve, 100));
      const out = document.querySelector('#node-1 .output_1').getBoundingClientRect();
      const d = document.querySelector('.main-path').getAttribute('d').trim().split(/\s+/);
      const canvas = df.precanvas.getBoundingClientRect();
      return { y: Number(d[2]), port: out.top + out.height / 2 - canvas.top };
    });
    check(B, 'canto da textarea não arrasta o nó', corner[0] === 100 && corner[1] === 100, corner);
    check(B, 'meio da textarea continua arrastando (draggable_inputs)', middle !== 100, middle);
    check(B, 'linha acompanha a textarea redimensionada', Math.abs(r.y - r.port) < 2, r);
    await p.close();
  } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }

  // updateSingleConnection
  try {
    const p = await page(browser);
    const r = await p.evaluate(() => {
      const df = new Drawflow(document.getElementById('d'));
      df.reroute = true;
      df.start();
      df.addNode('a', 1, 2, 50, 50, 'a', {}, 'A');
      df.addNode('b', 2, 1, 400, 50, 'b', {}, 'B');
      df.addNode('c', 1, 1, 400, 300, 'c', {}, 'C');
      df.addConnection(1, 2, 'output_1', 'input_1');
      df.addConnection(1, 3, 'output_2', 'input_1');
      df.setConnectionLabel(1, 2, 'output_1', 'input_1', 'yes');
      df.addReroutePoint(1, 2, 'output_1', 'input_1', 250, 200);
      const events = [];
      df.on('connectionUpdated', event => events.push(event));
      const from = { output_id: 1, input_id: 2, output_class: 'output_1', input_class: 'input_1' };
      const moved = df.updateSingleConnection(from, { input_class: 'input_2' });
      const toNode = df.updateSingleConnection({ output_id: '1', input_id: '2', output_class: 'output_1', input_class: 'input_2' }, { input_id: 'node-3', input_class: 'input_1' });
      const refused = {
        exists: df.updateSingleConnection({ output_id: 1, input_id: 3, output_class: 'output_2', input_class: 'input_1' }, { output_class: 'output_1' }),
        noPort: df.updateSingleConnection({ output_id: 1, input_id: 3, output_class: 'output_2', input_class: 'input_1' }, { input_class: 'input_9' }),
        missing: df.updateSingleConnection(from, { input_class: 'input_2' }),
        same: df.updateSingleConnection({ output_id: 1, input_id: 3, output_class: 'output_2', input_class: 'input_1' }, {}),
      };
      df.connection_validator = () => false;
      refused.validator = df.updateSingleConnection({ output_id: 1, input_id: 3, output_class: 'output_2', input_class: 'input_1' }, { input_id: 2 });
      const data = df.export().drawflow.Home.data;
      return {
        moved, toNode, refused, events: events.map(e => e.to.input_id + e.to.input_class),
        outs: data[1].outputs.output_1.connections, b: data[2].inputs, c: data[3].inputs.input_1.connections,
        label: df.getConnectionLabel(1, 3, 'output_1', 'input_1'),
        lines: document.querySelectorAll('.connection').length,
        points: document.querySelectorAll('.connection.node_in_node-3.output_1 .point').length,
      };
    });
    check(B, 'updateSingleConnection move de porta e de nó', r.moved && r.toNode && r.events.join() === '2input_2,3input_1' && r.outs.length === 1 && r.outs[0].node === '3' && r.b.input_1.connections.length === 0 && r.b.input_2.connections.length === 0 && r.c.length === 2 && r.lines === 2, r);
    check(B, 'updateSingleConnection mantém etiqueta e pontos', r.label === 'yes' && r.outs[0].points.length === 1 && r.points === 1, r);
    check(B, 'updateSingleConnection recusa o inválido', Object.values(r.refused).every(v => v === false), r.refused);
    check(B, 'sem erros (campos, grade, ligações)', p.errors.length === 0, p.errors);
    await p.close();
  } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }
};
