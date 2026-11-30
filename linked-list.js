// CivicPulse's core data structure: a doubly linked list of service tickets.
class TicketNode {
  constructor(ticket) {
    this.ticket = ticket;
    this.prev = null;
    this.next = null;
  }
}

class TicketList {
  constructor() {
    this.head = null;
    this.tail = null;
    this.length = 0;
  }

  append(ticket) {
    const node = new TicketNode(ticket);
    if (!this.head) this.head = this.tail = node;
    else {
      node.prev = this.tail;
      this.tail.next = node;
      this.tail = node;
    }
    this.length++;
    return node;
  }

  findById(id) {
    let current = this.head;
    while (current) {
      if (current.ticket.id === id) return current;
      current = current.next;
    }
    return null;
  }

  remove(id) {
    const node = this.findById(id);
    if (!node) return null;

    if (node.prev) node.prev.next = node.next;
    else this.head = node.next;

    if (node.next) node.next.prev = node.prev;
    else this.tail = node.prev;

    node.prev = node.next = null;
    this.length--;
    return node.ticket;
  }

  toArray(direction = "forward") {
    const result = [];
    let current = direction === "backward" ? this.tail : this.head;
    while (current) {
      result.push(current.ticket);
      current = direction === "backward" ? current.prev : current.next;
    }
    return result;
  }

  update(id, changes) {
    const node = this.findById(id);
    if (!node) return null;
    node.ticket = { ...node.ticket, ...changes, id: node.ticket.id };
    return node.ticket;
  }

  get size() { return this.length; }
}

module.exports = { TicketList };
