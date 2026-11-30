// Where connections meet the nodes: port dots, ports inside the node content (data-drawflow-port) and the
// spread of several connections on one port (connection_spread). updateConnectionNodes redraws from here
const PORT_ATTR = 'data-drawflow-port';

export default {
  // Box of an element in canvas pixels (zoom and pan removed)
  canvasBox(ele) {
    const rect = ele.getBoundingClientRect();
    const canvas = this.precanvas.getBoundingClientRect();
    const scale_x = (this.precanvas.clientWidth / (this.precanvas.clientWidth * this.zoom)) || 0;
    const scale_y = (this.precanvas.clientHeight / (this.precanvas.clientHeight * this.zoom)) || 0;
    return { x: (rect.x - canvas.x) * scale_x, y: (rect.y - canvas.y) * scale_y, width: ele.offsetWidth, height: ele.offsetHeight };
  },

  // Element of the node content marked as a port, or the port dot
  portElement(nodeEle, portClass) {
    return nodeEle.querySelector('.drawflow_content_node [' + PORT_ATTR + '="' + portClass + '"]') || nodeEle.querySelector('.' + portClass);
  },

  // Point where a connection meets a port: the center of a dot; the middle of the side of a content port
  // (left for inputs and right for outputs, or top and bottom in vertical)
  portAnchor(nodeEle, portClass) {
    const ele = this.portElement(nodeEle, portClass);
    const box = this.canvasBox(ele);
    if(!ele.hasAttribute(PORT_ATTR)) {
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }
    const input = portClass.startsWith('input_');
    if(this.connection_direction === 'vertical') {
      return { x: box.x + box.width / 2, y: input ? box.y : box.y + box.height };
    }
    return { x: input ? box.x : box.x + box.width, y: box.y + box.height / 2 };
  },

  // Center of a reroute point
  pointCenter(point) {
    const box = this.canvasBox(point);
    return { x: box.x + this.reroute_width, y: box.y + this.reroute_width };
  },

  // Ports of the content get the class drawflow-content-port on their dot, which the CSS hides
  markContentPorts(nodeEle) {
    if(!nodeEle) {
      return;
    }
    const names = Array.from(nodeEle.querySelectorAll('.drawflow_content_node [' + PORT_ATTR + ']')).map(ele => ele.getAttribute(PORT_ATTR));
    nodeEle.querySelectorAll('.inputs > .input, .outputs > .output').forEach(dot => {
      dot.classList.toggle('drawflow-content-port', names.includes(dot.classList[1]));
    });
  },

  // The port dot of a content port under the pointer (kind 'input' or 'output'), or null
  contentPortAt(ele, kind) {
    const port = ele && ele.closest ? ele.closest('[' + PORT_ATTR + '^="' + kind + '_"]') : null;
    const node = port && port.closest('.drawflow-node');
    return node ? node.querySelector('.' + kind + 's > .' + port.getAttribute(PORT_ATTR)) : null;
  },

  // Input where a dragged connection is released: a dot, a content port, or with force_first_input the
  // first input of the node. Returns { input_id: 'node-5', input_class } or null
  connectionInputAt(ele) {
    if(!ele || !ele.closest) {
      return null;
    }
    if(ele.classList[0] === 'input') {
      return { input_id: ele.parentElement.parentElement.id, input_class: ele.classList[1] };
    }
    const dot = this.contentPortAt(ele, 'input');
    if(dot) {
      return { input_id: dot.parentElement.parentElement.id, input_class: dot.classList[1] };
    }
    const node = ele.closest('.drawflow-node');
    if(this.force_first_input && node) {
      return { input_id: node.id, input_class: this.firstInputClass(node.id.slice(5)) };
    }
    return null;
  },

  // Offset of one end of a connection among the connections of the same port, ordered by the position of
  // their other end so that they do not cross
  spreadOffset(svg, side) {
    if(!this.connection_spread) {
      return { x: 0, y: 0 };
    }
    const list = svg.classList;
    const selector = side === 'output' ? '.connection.' + list[2] + '.' + list[3] : '.connection.' + list[1] + '.' + list[4];
    const siblings = Array.from(this.precanvas.querySelectorAll(selector));
    if(siblings.length < 2) {
      return { x: 0, y: 0 };
    }
    const vertical = this.connection_direction === 'vertical';
    const other = connection => {
      const classes = connection.classList;
      const node = side === 'output' ? this.container.querySelector('#' + classes[1].slice(8)) : this.container.querySelector('#' + classes[2].slice(9));
      const anchor = this.portAnchor(node, side === 'output' ? classes[4] : classes[3]);
      return vertical ? anchor.x : anchor.y;
    };
    const keys = new Map(siblings.map(connection => [connection, other(connection)]));
    siblings.sort((a, b) => (keys.get(a) - keys.get(b)) || (a.getAttribute('class') < b.getAttribute('class') ? -1 : 1));
    const delta = (siblings.indexOf(svg) - (siblings.length - 1) / 2) * this.connection_spread_gap;
    return vertical ? { x: delta, y: 0 } : { x: 0, y: delta };
  },

  // Path of one connection, with its reroute points
  redrawConnection(svg) {
    const list = svg.classList;
    const out_node = this.container.querySelector('#' + list[2].slice(9));
    const in_node = this.container.querySelector('#' + list[1].slice(8));
    if(!out_node || !in_node) {
      return;
    }
    const add = (point, offset) => ({ x: point.x + offset.x, y: point.y + offset.y });
    const start = add(this.portAnchor(out_node, list[3]), this.spreadOffset(svg, 'output'));
    const end = add(this.portAnchor(in_node, list[4]), this.spreadOffset(svg, 'input'));
    const points = Array.from(svg.querySelectorAll('.point')).map(point => this.pointCenter(point));
    if(points.length === 0) {
      svg.children[0].setAttributeNS(null, 'd', this.createCurvature(start.x, start.y, end.x, end.y, this.curvature, 'openclose'));
      return;
    }
    const stops = [start].concat(points, [end]);
    const paths = [];
    for(let i = 0; i < stops.length - 1; i++) {
      const type = i === 0 ? 'open' : (i === stops.length - 2 ? 'close' : 'other');
      const curvature = type === 'other' ? this.reroute_curvature : this.reroute_curvature_start_end;
      paths.push(this.createCurvature(stops[i].x, stops[i].y, stops[i + 1].x, stops[i + 1].y, curvature, type));
    }
    if(this.reroute_fix_curvature) {
      paths.forEach((d, i) => svg.children[i].setAttributeNS(null, 'd', d));
    } else {
      svg.children[0].setAttributeNS(null, 'd', paths.join(''));
    }
  },

  // Redraws every connection of a node; with connection_spread, also the others that share its ports
  updateConnectionNodes(id) {
    id = this.nodeElementId(id);
    this.markContentPorts(this.container.querySelector('#' + id));
    const connections = new Set(this.container.querySelectorAll('.node_out_' + id + ', .node_in_' + id));
    if(this.connection_spread) {
      Array.from(connections).forEach(svg => {
        const list = svg.classList;
        this.container.querySelectorAll('.connection.' + list[2] + '.' + list[3] + ', .connection.' + list[1] + '.' + list[4]).forEach(other => connections.add(other));
      });
    }
    connections.forEach(svg => {
      this.redrawConnection(svg);
      this.updateConnectionArrows(svg);
      this.updateConnectionLabel(svg);
    });
  },
};
