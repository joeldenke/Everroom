<script lang="ts">
	import { m } from '../paraglide/messages.js';
</script>

<ul>
	<li>{m.vandtia_rule_goal()}</li>
	<li>{m.vandtia_rule_lay()}</li>
	<li>{m.vandtia_rule_special()}</li>
	<li>{m.vandtia_rule_stuck()}</li>
	<li>{m.vandtia_rule_end()}</li>
</ul>

<style>
	ul {
		margin: 0.6rem 0;
		padding-inline-start: 1.2rem;
	}

	li {
		margin-block-end: 0.4rem;
	}
</style>
