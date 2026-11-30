// Ports inside the node content, spread of connections on one port, auto-pan, Vue data props and silent mode
const { check, page } = require('../helpers');

const ROWS = '<div class="title">Rows</div><p data-drawflow-port="input_1">One</p><p data-drawflow-port="input_2">Two</p>' +
  '<p data-drawflow-port="input_3">Three</p><span data-drawflow-port="output_1">Out</span>';

module.exports = async function (browser, B) {
  // Content ports: anchors, hidden dots, drop on a text, drag from a text, import
  try {
    const p = await page(browser);
    await p.evaluate(rows => {
      const df = new Drawflow(document.getElementById('d')); df.start(); window.df = df;
      df.addNode('src', 0, 2, 50, 80, 'src', {}, 'Source');
      df.addNode('rows', 3, 1, 400, 60, 'rows', {}, rows);
      df.addNode('end', 1, 0, 750, 300, 'end', {}, 'End');
      df.addConnection(1, 2, 'output_1', 'input_2');
    }, ROWS);
    const anchors = await p.evaluate(() => {
      const canvas = df.precanvas.getBoundingClientRect();
      const row = document.querySelector('#node-2 [data-drawflow-port="input_2"]').getBoundingClientRect();
      const d = document.querySelector('.main-path').getAttribute('d').trim().split(/\s+/);
      return {
        end: [Number(d[d.length - 2]), Number(d[d.length - 1])], row: [row.left - canvas.left, row.top + row.height / 2 - canvas.top],
        hidden: getComputedStyle(document.querySelector('#node-2 .inputs .input_2')).visibility,
        shown: getComputedStyle(document.querySelector('#node-1 .outputs .output_1')).visibility,
      };
    });
    // Drop a new connection on the third text
    const out = await p.locator('#node-1 .output_2').boundingBox();
    const three = await p.locator('#node-2 [data-drawflow-port="input_3"]').boundingBox();
    await p.mouse.move(out.x + out.width / 2, out.y + out.height / 2); await p.mouse.down();
    await p.mouse.move(three.x + 10, three.y + three.height / 2, { steps: 6 });
    const highlight = await p.evaluate(() => document.getElementById('node-2').classList.contains('connection-target'));
    await p.mouse.up();
    // Drag from the content output to the last node
    const from = await p.locator('#node-2 [data-drawflow-port="output_1"]').boundingBox();
    const target = await p.locator('#node-3 .input_1').boundingBox();
    await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await p.mouse.down();
    await p.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 6 });
    await p.mouse.up();
    const r = await p.evaluate(() => {
      const data = df.export();
      const position = df.getNodeFromId(2).pos_x;
      df.import(data);
      const canvas = df.precanvas.getBoundingClientRect();
      const span = document.querySelector('#node-2 [data-drawflow-port="output_1"]').getBoundingClientRect();
      const path = document.querySelector('.connection.node_out_node-2 .main-path').getAttribute('d').trim().split(/\s+/);
      return {
        inputs: data.drawflow.Home.data[2].inputs, outputs: data.drawflow.Home.data[2].outputs.output_1.connections,
        position, start: [Number(path[1]), Number(path[2])], span: [span.right - canvas.left, span.top + span.height / 2 - canvas.top],
        hiddenAfterImport: getComputedStyle(document.querySelector('#node-2 .outputs .output_1')).visibility,
      };
    });
    const near = (a, b) => Math.abs(a[0] - b[0]) < 1.5 && Math.abs(a[1] - b[1]) < 1.5;
    check(B, 'porta no conteúdo: linha entra na lateral do texto e a bolinha some', near(anchors.end, anchors.row) && anchors.hidden === 'hidden' && anchors.shown === 'visible', anchors);
    check(B, 'soltar sobre um texto conecta à porta dele', highlight && r.inputs.input_3.connections.length === 1 && r.inputs.input_3.connections[0].node === '1' && r.inputs.input_2.connections.length === 1, { highlight, inputs: r.inputs });
    check(B, 'arrastar de um texto de saída cria a ligação sem mover o nó', r.outputs.length === 1 && r.outputs[0].node === '3' && r.position === 400, r);
    check(B, 'porta no conteúdo depois do import', near(r.start, r.span) && r.hiddenAfterImport === 'hidden', r);
    check(B, 'sem erros (portas no conteúdo)', p.errors.length === 0, p.errors);
    await p.close();
  } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }

  // connection_spread
  for (const direction of ['horizontal', 'vertical']) {
    try {
      const p = await page(browser);
      const r = await p.evaluate(direction => {
        const df = new Drawflow(document.getElementById('d'));
        df.connection_direction = direction;
        df.start();
        const vertical = direction === 'vertical';
        df.addNode('hub', 1, 1, vertical ? 400 : 60, vertical ? 40 : 300, 'hub', {}, 'Hub');
        [0, 1, 2].forEach(i => df.addNode('t' + i, 1, 0, vertical ? 150 + i * 250 : 500, vertical ? 450 : 80 + i * 220, 't', {}, 'T' + i));
        [2, 3, 4].forEach(id => df.addConnection(1, id, 'output_1', 'input_1'));
        const starts = (ids = [2, 3, 4]) => ids.map(id => {
          const d = document.querySelector('.connection.node_in_node-' + id + ' .main-path').getAttribute('d').trim().split(/\s+/);
          return [Number(d[1]), Number(d[2])];
        });
        const before = starts();
        df.connection_spread = true;
        df.connection_spread_gap = 12;
        df.updateConnectionNodes(1);
        const after = starts();
        df.removeSingleConnection(1, 3, 'output_1', 'input_1');
        df.removeSingleConnection(1, 4, 'output_1', 'input_1');
        df.updateConnectionNodes(1);
        return { before, after, single: starts([2])[0] };
      }, direction);
      const axis = direction === 'vertical' ? 0 : 1, other = 1 - axis;
      const same = r.before.every(s => s[axis] === r.before[0][axis]);
      const deltas = r.after.map((s, i) => s[axis] - r.before[i][axis]);
      check(B, `connection_spread distribui e ordena as pontas (${direction})`, same && Math.abs(deltas[0] + 12) < 0.01 && Math.abs(deltas[1]) < 0.01 && Math.abs(deltas[2] - 12) < 0.01 && r.after.every((s, i) => s[other] === r.before[i][other]), r);
      check(B, `connection_spread não mexe em ligação única (${direction})`, r.single[axis] === r.before[0][axis], r);
      await p.close();
    } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }
  }

  // Auto-pan near the edge while dragging a node, and while drawing a connection
  try {
    const p = await page(browser);
    await p.evaluate(() => {
      const df = new Drawflow(document.getElementById('d'));
      df.auto_pan = true;
      df.start(); window.df = df;
      df.addNode('a', 1, 1, 300, 300, 'a', {}, 'A');
      window.moved = 0;
      df.on('nodeMoved', () => window.moved++);
    });
    const box = await p.locator('#node-1').boundingBox();
    await p.mouse.move(box.x + 20, box.y + 10); await p.mouse.down();
    await p.mouse.move(995, box.y + 10, { steps: 8 });
    await p.waitForTimeout(400);
    const during = await p.evaluate(() => {
      const node = document.getElementById('node-1').getBoundingClientRect();
      return { canvas: df.canvas_x, pos: df.getNodeFromId(1).pos_x, screen: node.left };
    });
    await p.mouse.move(990, box.y + 10);
    await p.mouse.up();
    await p.waitForTimeout(150);
    const after = await p.evaluate(() => ({ canvas: df.canvas_x, moved: window.moved, frame: df.auto_pan_frame }));
    check(B, 'auto-pan move o canvas e o nó continua sob o ponteiro', during.canvas < -20 && during.pos > 900 && Math.abs(during.screen - (995 - 20)) < 30 && after.moved === 1 && !after.frame, { during, after });
    // Middle of the editor: no auto-pan
    const node = await p.locator('#node-1').boundingBox();
    await p.mouse.move(node.x + 20, node.y + 10); await p.mouse.down();
    await p.mouse.move(500, 350, { steps: 4 });
    await p.waitForTimeout(200);
    const middle = await p.evaluate(() => df.canvas_x);
    await p.mouse.up();
    check(B, 'auto-pan parado longe da borda e ao soltar', middle === after.canvas, { middle, after });
    check(B, 'sem erros (auto-pan)', p.errors.length === 0, p.errors);
    await p.close();
  } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }

  // vue_data_props (with a render that has the shape of Vue 3) and silent mode
  try {
    const p = await page(browser);
    const r = await p.evaluate(() => {
      const fake = { version: 3, h: (component, props) => ({ component, props }), render: (vnode, element) => { element.textContent = JSON.stringify(vnode.props); } };
      const make = vueDataProps => {
        const div = document.createElement('div');
        div.style.cssText = 'width:500px;height:300px;position:relative';
        document.body.appendChild(div);
        const df = new Drawflow(div, fake, {});
        df.vue_data_props = vueDataProps;
        df.start();
        df.registerNode('card', {}, { color: 'red' }, {});
        const id = df.addNode('card', 0, 0, 10, 10, 'card', { title: 'Hi' }, 'card', 'vue');
        df.import(df.export());
        return JSON.parse(div.querySelector('#node-' + id + ' .drawflow_content_node').textContent);
      };
      const props = { off: make(false), on: make(true) };

      const df = new Drawflow(document.getElementById('d'));
      df.history = true;
      df.start();
      const events = [];
      ['nodeCreated', 'connectionCreated', 'nodeMoved'].forEach(name => df.on(name, () => events.push(name)));
      const result = df.silently(editor => {
        const a = editor.addNode('a', 1, 1, 10, 10, 'a', {}, 'A');
        const b = editor.addNode('b', 1, 1, 300, 10, 'b', {}, 'B');
        editor.addConnection(a, b, 'output_1', 'input_1');
        editor.setNodePosition(b, 320, 40);
        return 'done';
      });
      const silentEvents = events.length;
      const stepUndo = df.undo();
      const nodesAfterUndo = Object.keys(df.export().drawflow.Home.data).length;
      df.addNode('c', 0, 0, 10, 200, 'c', {}, 'C');
      return { props, result, silentEvents, events, stepUndo, nodesAfterUndo, silent: df.silent };
    });
    check(B, 'vue_data_props passa os dados do nó como props', JSON.stringify(r.props.off) === '{"color":"red"}' && JSON.stringify(r.props.on) === '{"color":"red","title":"Hi"}', r.props);
    check(B, 'silently: sem eventos e um passo de desfazer', r.result === 'done' && r.silentEvents === 0 && r.stepUndo && r.nodesAfterUndo === 0 && r.silent === false && r.events.join() === 'nodeCreated', r);
    check(B, 'sem erros (Vue e silencioso)', p.errors.length === 0, p.errors);
    await p.close();
  } catch (e) { check(B, 'execução', false, e.message.split('\n')[0]); }
};
