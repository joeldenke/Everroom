<script lang="ts">
	import { m } from '../paraglide/messages.js';
</script>

<details>
	<summary>{m.vandtia_rules()}</summary>
	<ul>
		<li>{m.vandtia_rule_goal()}</li>
		<li>{m.vandtia_rule_lay()}</li>
		<li>{m.vandtia_rule_special()}</li>
		<li>{m.vandtia_rule_stuck()}</li>
		<li>{m.vandtia_rule_end()}</li>
	</ul>
</details>

<style>
	ul {
		margin: 0 0 0.6rem;
		padding-inline-start: 1.2rem;
	}

	summary {
		display: list-item;
		padding-block: 0.6rem;
		min-block-size: 24px;
		cursor: pointer;
	}

	li {
		margin-block-end: 0.4rem;
	}
</style>
